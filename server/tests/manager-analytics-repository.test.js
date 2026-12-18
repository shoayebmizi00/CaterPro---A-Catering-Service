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
          },
        ],
        bookingTrends: [{ _id: "2026-01", count: 4 }],
        bookingStatusDistribution: [{ _id: "Completed", count: 1 }],
        popularPackages: [{ _id: "Garden Feast", bookings: 2 }],
      },
    ]);
    mocks.paymentAggregate.mockResolvedValue([
      {
        received: [{ count: 1, amount: { toString: () => "500.00" } }],
        pending: [{ count: 1, amount: { toString: () => "100.00" } }],
        failed: [{ count: 2, amount: { toString: () => "200.00" } }],
        monthlyRevenue: [
          { _id: "2026-01", amount: { toString: () => "500.00" } },
        ],
      },
    ]);
  });

  it("counts only verified Paid transactions as revenue and keeps other statuses separate", async () => {
    const result = await getManagerAnalytics(
      "manager-one",
      new Date("2026-01-15T00:00:00.000Z"),
    );

    expect(result).toMatchObject({
      totalPackages: 2,
      totalBookingRequests: 4,
      totalRevenueReceived: "500.00",
      successfulTransactions: { count: 1, amount: "500.00" },
      pendingPayments: { count: 1, amount: "100.00" },
      failedTransactions: { count: 2, amount: "200.00" },
      completedEventsAwaitingPayment: 1,
    });

    const facet = mocks.paymentPipeline.find((stage) => stage.$facet).$facet;
    expect(facet.received[0].$match).toEqual({
      paymentStatus: "Paid",
      "verification.verified": true,
    });
    expect(facet.pending[0].$match.paymentStatus.$in).toEqual([
      "Initiated",
      "PendingVerification",
    ]);
    expect(facet.failed[0].$match.paymentStatus.$in).toEqual([
      "Failed",
      "Cancelled",
      "Expired",
    ]);
    expect(
      mocks.paymentPipeline.some((stage) =>
        JSON.stringify(stage).includes("manager-one"),
      ),
    ).toBe(true);

    const bookingFacet = mocks.bookingPipeline.find(
      (stage) => stage.$facet,
    ).$facet;
    const bookingGroup = bookingFacet.summary.find(
      (stage) => stage.$group,
    ).$group;
    expect(bookingGroup.confirmedBookings.$sum.$cond[0]).toEqual({
      $eq: ["$bookingStatus", "Confirmed"],
    });
  });
});
