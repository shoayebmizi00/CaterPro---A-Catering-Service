import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  packageCountDocuments: vi.fn(),
  bookingAggregate: vi.fn(),
  paymentAggregate: vi.fn(),
  bookingPipeline: null,
  paymentPipeline: null,
}));

vi.mock("../src/database/connection.js", () => ({
  getCollection: (name) => {
    if (name === "packages") {
      return { countDocuments: mocks.packageCountDocuments };
    }
    if (name === "bookings") {
      return {
        aggregate: (pipeline) => {
          mocks.bookingPipeline = pipeline;
          return { toArray: mocks.bookingAggregate };
        },
      };
    }
    if (name === "payments") {
      return {
        aggregate: (pipeline) => {
          mocks.paymentPipeline = pipeline;
          return { toArray: mocks.paymentAggregate };
        },
      };
    }
    throw new Error(`Unexpected collection: ${name}`);
  },
}));

const { getManagerAnalytics } =
  await import("../src/modules/analytics/manager-analytics.repository.js");

describe("manager analytics repository", () => {
  beforeEach(() => {
    for (const mock of [
      mocks.packageCountDocuments,
      mocks.bookingAggregate,
      mocks.paymentAggregate,
    ]) {
      mock.mockReset();
    }
    mocks.bookingPipeline = null;
    mocks.paymentPipeline = null;
    mocks.packageCountDocuments.mockResolvedValue(2);
    mocks.bookingAggregate.mockResolvedValue([
      {
        summary: [
          {
            totalBookingRequests: 4,
            confirmedBookings: 1,
            completedEvents: 1,
            completedEventsAwaitingPayment: 1,
            completedBookingAmount: { toString: () => "1200.00" },
          },
        ],
        bookingTrends: [{ _id: "2026-01", count: 4 }],
        bookingStatusDistribution: [{ _id: "Completed", count: 1 }],
        popularPackages: [{ _id: "Garden Feast", bookings: 2 }],
      },
    ]);
    // Shape produced by payment-metrics.js paymentSummaryStages()
    mocks.paymentAggregate.mockResolvedValue([
      {
        summary: [
          {
            receivedCount: 1,
            receivedAmount: { toString: () => "500.00" },
            refundedCount: 1,
            refundedAmount: { toString: () => "50.00" },
            pendingCount: 1,
            pendingAmount: { toString: () => "100.00" },
            failedCount: 2,
            failedAmount: { toString: () => "200.00" },
            grossAmount: { toString: () => "550.00" },
            netRevenueReceived: { toString: () => "500.00" },
            totalCount: 5,
          },
        ],
        monthlyRevenue: [
          { _id: "2026-01", amount: { toString: () => "500.00" } },
        ],
      },
    ]);
  });

  it("maps the aggregated buckets onto the documented revenue figures", async () => {
    const result = await getManagerAnalytics(
      "manager-one",
      new Date("2026-01-15T00:00:00.000Z"),
    );

    expect(result).toMatchObject({
      totalPackages: 2,
      totalBookingRequests: 4,
      confirmedBookings: 1,
      completedEvents: 1,
      completedEventsAwaitingPayment: 1,
      completedBookingAmount: "1200.00",
      // net = gross - refunds = 550.00 - 50.00
      totalRevenueReceived: "500.00",
      netRevenueReceived: "500.00",
      grossCollected: "550.00",
      successfulTransactions: { count: 1, amount: "500.00" },
      refundedTransactions: { count: 1, amount: "50.00" },
      pendingPayments: { count: 1, amount: "100.00" },
      failedTransactions: { count: 2, amount: "200.00" },
      monthlyRevenue: [{ month: "2026-01", amount: "500.00" }],
      bookingTrends: [{ month: "2026-01", count: 4 }],
      bookingStatusDistribution: [{ status: "Completed", count: 1 }],
      popularPackages: [{ name: "Garden Feast", bookings: 2 }],
    });
  });

  it("scopes the payment pipeline to the manager before any grouping", async () => {
    await getManagerAnalytics(
      "manager-one",
      new Date("2026-01-15T00:00:00.000Z"),
    );

    // $match must come first so the manager_payment_revenue index can be used
    expect(mocks.paymentPipeline[0]).toEqual({
      $match: { managerId: "manager-one" },
    });
    expect(
      mocks.paymentPipeline.some((stage) => stage.$lookup?.from === "bookings"),
    ).toBe(true);
    expect(
      mocks.paymentPipeline.some(
        (stage) => stage.$match?.["booking.0"]?.$exists === true,
      ),
    ).toBe(true);

    const facet = mocks.paymentPipeline.find((stage) => stage.$facet).$facet;
    const summaryStages = facet.summary;
    expect(summaryStages).toHaveLength(2);

    // $group buckets: verified Paid is the only "received" money
    const group = summaryStages[0].$group;
    expect(group.receivedAmount.$sum.$cond[0]).toEqual({
      $and: [
        { $eq: ["$paymentStatus", "Paid"] },
        { $eq: ["$verification.verified", true] },
      ],
    });
    expect(group.refundedAmount.$sum.$cond[0]).toEqual({
      $in: ["$paymentStatus", ["Refunded"]],
    });
    expect(group.pendingAmount.$sum.$cond[0]).toEqual({
      $in: ["$paymentStatus", ["Initiated", "PendingVerification"]],
    });
    expect(group.failedAmount.$sum.$cond[0]).toEqual({
      $in: ["$paymentStatus", ["Failed", "Cancelled", "Expired"]],
    });
    expect(group.grossAmount.$sum.$add).toHaveLength(2);

    // $project applies the refund formula in the database
    expect(summaryStages[1].$project.netRevenueReceived).toEqual({
      $subtract: ["$grossAmount", "$refundedAmount"],
    });

    // monthly revenue only counts verified captures inside the window
    expect(facet.monthlyRevenue[0].$match).toMatchObject({
      paymentStatus: "Paid",
      "verification.verified": true,
    });
    expect(facet.monthlyRevenue[0].$match.verifiedAt.$gte).toEqual(
      new Date("2025-02-01T00:00:00.000Z"),
    );
  });

  it("counts completed events and contracted amounts in one booking pass", async () => {
    await getManagerAnalytics(
      "manager-one",
      new Date("2026-01-15T00:00:00.000Z"),
    );

    expect(mocks.bookingPipeline[0]).toEqual({ $match: { managerId: "manager-one" } });

    const bookingFacet = mocks.bookingPipeline.find(
      (stage) => stage.$facet,
    ).$facet;
    const bookingGroup = bookingFacet.summary.find(
      (stage) => stage.$group,
    ).$group;
    expect(bookingGroup.confirmedBookings.$sum.$cond[0]).toEqual({
      $eq: ["$bookingStatus", "Confirmed"],
    });
    expect(bookingGroup.completedEventsAwaitingPayment.$sum.$cond[0]).toEqual({
      $and: [
        { $eq: ["$bookingStatus", "Completed"] },
        { $eq: ["$paymentStatus", "Unpaid"] },
      ],
    });
    expect(bookingGroup.completedBookingAmount.$sum.$cond[0]).toEqual({
      $eq: ["$bookingStatus", "Completed"],
    });
    expect(bookingFacet.bookingTrends[0].$match.createdAt.$gte).toEqual(
      new Date("2025-02-01T00:00:00.000Z"),
    );
  });
});
