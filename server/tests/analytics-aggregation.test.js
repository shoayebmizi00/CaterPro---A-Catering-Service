import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Decimal128, MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";

/**
 * Phase 18 aggregation tests.
 *
 * These run against a real in-memory MongoDB so every pipeline stage ($match,
 * $facet, $group, $lookup, $project, $sort, $dateToString) is executed by the
 * database, then compared with values calculated by hand below. No documents
 * are ever loaded into Node.js to produce a metric.
 */

const dbHandle = vi.hoisted(() => ({ db: null }));

vi.mock("../src/database/connection.js", () => ({
  getCollection: (name) => {
    if (!dbHandle.db) {
      throw new Error("Analytics test database is not ready.");
    }
    return dbHandle.db.collection(name);
  },
  getMongoClient: () => {
    throw new Error("Analytics tests do not use the shared Mongo client.");
  },
}));

const memory = await (async () => {
  try {
    const server = await MongoMemoryServer.create();
    const client = await MongoClient.connect(server.getUri());
    return { server, client };
  } catch (error) {
    console.warn(
      "[analytics-aggregation] mongodb-memory-server unavailable, skipping:",
      error.message,
    );
    return null;
  }
})();

dbHandle.db = memory?.client.db("caterpro_analytics_test") ?? null;

const { getCustomerAnalytics } = await import(
  "../src/modules/analytics/customer-analytics.repository.js"
);
const { getManagerAnalytics } = await import(
  "../src/modules/analytics/manager-analytics.repository.js"
);
const { getAdminAnalytics } = await import(
  "../src/modules/analytics/admin-analytics.repository.js"
);
const { initializeIndexes } = await import("../src/database/indexes.js");

// Importing repositories registers the index definitions these pipelines use.
await import("../src/modules/bookings/bookings.repository.js");
await import("../src/modules/payments/payments.repository.js");
await import("../src/modules/admin/users.repository.js");
await import("../src/modules/packages/packages.repository.js");

afterAll(async () => {
  await memory?.client.close();
  await memory?.server.stop();
});

/** Fixed clock so the 12-month windows are deterministic: monthStart = 2026-01-01. */
const NOW = new Date("2026-12-15T00:00:00.000Z");
const MONTH_START = new Date("2026-01-01T00:00:00.000Z");
const JUST_BEFORE_MONTH_START = new Date("2025-12-31T23:59:59.999Z");

function decimal(value) {
  return Decimal128.fromString(String(value));
}

function date(value) {
  return new Date(value);
}

/**
 * Hand-built platform:
 *
 * users     cust-1..3 (customer), mgr-1..2 (manager), adm-1 (admin)
 * packages  pkg-1/2 (mgr-1), pkg-3 (mgr-2)
 * bookings  b1..b8 (see table), payments pay-1..pay-11
 *
 * Money expectations below are calculated by hand from this seed.
 */
async function seedPlatform(db) {
  await db.collection("users").insertMany([
    { _id: "cust-1", name: "Customer One", email: "c1@example.test", role: "customer", status: "active", createdAt: date("2026-01-02") },
    { _id: "cust-2", name: "Customer Two", email: "c2@example.test", role: "customer", status: "active", createdAt: date("2026-02-02") },
    { _id: "cust-3", name: "Customer Three", email: "c3@example.test", role: "customer", status: "active", createdAt: date("2026-03-02") },
    { _id: "mgr-1", name: "Manager One", email: "m1@example.test", role: "manager", status: "active", createdAt: date("2026-01-03") },
    { _id: "mgr-2", name: "Manager Two", email: "m2@example.test", role: "manager", status: "active", createdAt: date("2026-01-04") },
    { _id: "adm-1", name: "Administrator", email: "a1@example.test", role: "admin", status: "active", createdAt: date("2026-01-05") },
  ]);

  await db.collection("packages").insertMany([
    { _id: "pkg-1", managerId: "mgr-1", name: "Garden Feast", slug: "garden-feast", publicationStatus: "published", isActive: true, createdAt: date("2026-02-01") },
    { _id: "pkg-2", managerId: "mgr-1", name: "Royal Feast", slug: "royal-feast", publicationStatus: "draft", isActive: true, createdAt: date("2026-02-15") },
    { _id: "pkg-3", managerId: "mgr-2", name: "Street Grill", slug: "street-grill", publicationStatus: "published", isActive: true, createdAt: date("2026-03-01") },
  ]);

  await db.collection("bookings").insertMany([
    { _id: "b1", customerId: "cust-1", managerId: "mgr-1", bookingStatus: "Completed", paymentStatus: "Paid", createdAt: date("2026-11-05"), eventDate: date("2026-11-10"), eventType: "Wedding", guestCount: 120, currency: "BDT", pricePerPersonSnapshot: decimal(5000), totalAmount: decimal(5000), packageSnapshot: { name: "Garden Feast" }, statusHistory: [] },
    { _id: "b2", customerId: "cust-1", managerId: "mgr-1", bookingStatus: "Confirmed", paymentStatus: "Unpaid", createdAt: date("2026-06-10"), eventDate: date("2026-07-01"), eventType: "Birthday", guestCount: 40, currency: "BDT", pricePerPersonSnapshot: decimal(3000), totalAmount: decimal(3000), packageSnapshot: { name: "Garden Feast" }, statusHistory: [] },
    // exactly on a month-start boundary → grouped into 2026-03
    { _id: "b3", customerId: "cust-2", managerId: "mgr-1", bookingStatus: "Pending", paymentStatus: "Unpaid", createdAt: new Date("2026-03-01T00:00:00.000Z"), eventDate: date("2026-03-15"), eventType: "Corporate", guestCount: 60, currency: "BDT", pricePerPersonSnapshot: decimal(2000), totalAmount: decimal(2000), packageSnapshot: { name: "Royal Feast" }, statusHistory: [] },
    // one millisecond before the boundary → excluded from trends, counted elsewhere
    { _id: "b4", customerId: "cust-2", managerId: "mgr-1", bookingStatus: "Cancelled", paymentStatus: "Unpaid", createdAt: JUST_BEFORE_MONTH_START, eventDate: date("2026-01-20"), eventType: "Anniversary", guestCount: 30, currency: "BDT", pricePerPersonSnapshot: decimal(1000), totalAmount: decimal(1000), packageSnapshot: { name: "Royal Feast" }, statusHistory: [] },
    { _id: "b5", customerId: "cust-3", managerId: "mgr-1", bookingStatus: "Completed", paymentStatus: "Unpaid", createdAt: MONTH_START, eventDate: date("2026-01-10"), eventType: "Wedding", guestCount: 200, currency: "BDT", pricePerPersonSnapshot: decimal(4000), totalAmount: decimal(4000), packageSnapshot: { name: "Garden Feast" }, statusHistory: [] },
    { _id: "b6", customerId: "cust-3", managerId: "mgr-2", bookingStatus: "Pending", paymentStatus: "Unpaid", createdAt: date("2026-12-01"), eventDate: date("2026-12-20"), eventType: "Birthday", guestCount: 50, currency: "BDT", pricePerPersonSnapshot: decimal(7000), totalAmount: decimal(7000), packageSnapshot: { name: "Street Grill" }, statusHistory: [] },
    { _id: "b7", customerId: "cust-1", managerId: "mgr-2", bookingStatus: "Cancelled", paymentStatus: "Unpaid", createdAt: date("2026-05-01"), eventDate: date("2026-05-18"), eventType: "Corporate", guestCount: 80, currency: "BDT", pricePerPersonSnapshot: decimal(1500), totalAmount: decimal(1500), packageSnapshot: { name: "Street Grill" }, statusHistory: [] },
    { _id: "b8", customerId: "cust-1", managerId: "mgr-1", bookingStatus: "Pending", paymentStatus: "Unpaid", createdAt: date("2026-12-10"), eventDate: date("2026-12-28"), eventType: "Engagement", guestCount: 70, currency: "BDT", pricePerPersonSnapshot: decimal(2500), totalAmount: decimal(2500), packageSnapshot: { name: "Garden Feast" }, statusHistory: [] },
  ]);

  await db.collection("payments").insertMany([
    // verified capture → revenue
    { _id: "pay-1", transactionId: "TXN-0001", bookingId: "b1", customerId: "cust-1", managerId: "mgr-1", amount: decimal(5000), currency: "BDT", provider: "sslcommerz", paymentStatus: "Paid", verification: { verified: true }, createdAt: date("2026-11-18"), verifiedAt: date("2026-11-20") },
    // pending
    { _id: "pay-2", transactionId: "TXN-0002", bookingId: "b2", customerId: "cust-1", managerId: "mgr-1", amount: decimal(3000), currency: "BDT", provider: "sslcommerz", paymentStatus: "PendingVerification", verification: { verified: false }, createdAt: date("2026-06-11"), verifiedAt: null },
    // failed
    { _id: "pay-3", transactionId: "TXN-0003", bookingId: "b7", customerId: "cust-1", managerId: "mgr-2", amount: decimal(1500), currency: "BDT", provider: "sslcommerz", paymentStatus: "Failed", verification: { verified: false }, createdAt: date("2026-05-02"), verifiedAt: null },
    // refunded → leaves the Paid bucket, subtracted from gross exactly once
    { _id: "pay-4", transactionId: "TXN-0004", bookingId: "b8", customerId: "cust-1", managerId: "mgr-1", amount: decimal(2500), currency: "BDT", provider: "sslcommerz", paymentStatus: "Refunded", verification: { verified: true }, createdAt: date("2026-12-10"), verifiedAt: date("2026-12-11") },
    // Paid but never verified → must never count as received revenue
    { _id: "pay-5", transactionId: "TXN-0005", bookingId: "b1", customerId: "cust-1", managerId: "mgr-1", amount: decimal(500), currency: "BDT", provider: "sslcommerz", paymentStatus: "Paid", verification: { verified: false }, createdAt: date("2026-11-19"), verifiedAt: null },
    { _id: "pay-6", transactionId: "TXN-0006", bookingId: "b3", customerId: "cust-2", managerId: "mgr-1", amount: decimal(2000), currency: "BDT", provider: "sslcommerz", paymentStatus: "Paid", verification: { verified: true }, createdAt: date("2026-03-02"), verifiedAt: date("2026-03-05") },
    { _id: "pay-7", transactionId: "TXN-0007", bookingId: "b6", customerId: "cust-3", managerId: "mgr-2", amount: decimal(7000), currency: "BDT", provider: "sslcommerz", paymentStatus: "Paid", verification: { verified: true }, createdAt: date("2026-12-03"), verifiedAt: date("2026-12-05") },
    // failed payment against a completed event
    { _id: "pay-8", transactionId: "TXN-0008", bookingId: "b5", customerId: "cust-3", managerId: "mgr-1", amount: decimal(4000), currency: "BDT", provider: "sslcommerz", paymentStatus: "Failed", verification: { verified: false }, createdAt: date("2026-01-05"), verifiedAt: null },
    // one millisecond before the window → excluded from monthly revenue only
    { _id: "pay-9", transactionId: "TXN-0009", bookingId: "b6", customerId: "cust-3", managerId: "mgr-2", amount: decimal(900), currency: "BDT", provider: "sslcommerz", paymentStatus: "Paid", verification: { verified: true }, createdAt: date("2025-12-30"), verifiedAt: JUST_BEFORE_MONTH_START },
    // pending (Initiated)
    { _id: "pay-10", transactionId: "TXN-0010", bookingId: "b4", customerId: "cust-2", managerId: "mgr-1", amount: decimal(1000), currency: "BDT", provider: "sslcommerz", paymentStatus: "Initiated", verification: { verified: false }, createdAt: date("2026-01-10"), verifiedAt: null },
    // verified exactly on the inclusive boundary → included in monthly revenue
    { _id: "pay-11", transactionId: "TXN-0011", bookingId: "b5", customerId: "cust-3", managerId: "mgr-1", amount: decimal(1000), currency: "BDT", provider: "sslcommerz", paymentStatus: "Paid", verification: { verified: true }, createdAt: MONTH_START, verifiedAt: MONTH_START },
  ]);
}

function money(value) {
  expect(Number.isNaN(Number(value))).toBe(false);
  return Number(value);
}

function buckets(rows) {
  return Object.fromEntries(rows.map((row) => [row.status, row]));
}

describe.skipIf(!memory)("analytics aggregation on an empty platform", () => {
  it("returns zeroed metrics instead of failing when no documents exist", async () => {
    const customer = await getCustomerAnalytics("missing-customer", NOW);
    expect(customer).toMatchObject({
      totalBookings: 0,
      pendingRequests: 0,
      confirmedBookings: 0,
      completedEvents: 0,
      cancelledBookings: 0,
      recentBookings: [],
      paymentBreakdown: {
        received: { count: 0 },
        refunded: { count: 0 },
        pending: { count: 0 },
        failed: { count: 0 },
        total: 0,
      },
    });
    expect(money(customer.totalAmountPaid)).toBe(0);
    expect(money(customer.grossAmountCollected)).toBe(0);
    expect(money(customer.totalAmountRefunded)).toBe(0);

    const manager = await getManagerAnalytics("missing-manager", NOW);
    expect(manager).toMatchObject({
      totalPackages: 0,
      totalBookingRequests: 0,
      confirmedBookings: 0,
      completedEvents: 0,
      completedEventsAwaitingPayment: 0,
      successfulTransactions: { count: 0 },
      pendingPayments: { count: 0 },
      failedTransactions: { count: 0 },
      refundedTransactions: { count: 0 },
      monthlyRevenue: [],
      bookingTrends: [],
      bookingStatusDistribution: [],
      popularPackages: [],
    });
    expect(money(manager.totalRevenueReceived)).toBe(0);

    const admin = await getAdminAnalytics(NOW);
    expect(admin).toMatchObject({
      totalCustomers: 0,
      totalManagers: 0,
      totalPackages: 0,
      totalBookings: 0,
      completedEvents: 0,
      paymentStatusDistribution: [],
      monthlyRevenue: [],
      bookingTrends: [],
      bookingStatusDistribution: [],
      popularPackages: [],
      recentActivity: [],
    });
    expect(money(admin.totalRevenueReceived)).toBe(0);
    expect(money(admin.grossCollected)).toBe(0);
  });
});

describe.skipIf(!memory)("analytics aggregation against a known seed dataset", () => {
  beforeAll(async () => {
    await seedPlatform(dbHandle.db);
  });

  describe("customer analytics", () => {
    it("counts every booking state for the authenticated customer only", async () => {
      // cust-1: b1 Completed, b2 Confirmed, b7 Cancelled, b8 Pending
      const customer = await getCustomerAnalytics("cust-1", NOW);

      expect(customer).toMatchObject({
        totalBookings: 4,
        pendingRequests: 1,
        confirmedBookings: 1,
        completedEvents: 1,
        cancelledBookings: 1,
      });
      // completed booking amount is contracted value, not money received
      expect(money(customer.completedBookingAmount)).toBe(5000);

      // recent activity newest first: b8 (12-10), b1 (11-05), b2 (06-10), b7 (05-01)
      expect(customer.recentBookings.map((booking) => booking.id)).toEqual([
        "b8",
        "b1",
        "b2",
        "b7",
      ]);
      expect(customer.recentBookings[0].bookingStatus).toBe("Pending");
    });

    it("separates received, pending, failed and refunded money", async () => {
      const customer = await getCustomerAnalytics("cust-1", NOW);

      // pay-1 5000 verified Paid; pay-5 500 Paid but unverified → excluded
      expect(money(customer.totalAmountPaid)).toBe(5000);
      expect(customer.paymentBreakdown.received).toEqual({
        count: 1,
        amount: "5000",
      });
      // pay-4 2500 refunded
      expect(money(customer.totalAmountRefunded)).toBe(2500);
      expect(customer.paymentBreakdown.refunded.count).toBe(1);
      // gross = received + refunded = 5000 + 2500
      expect(money(customer.grossAmountCollected)).toBe(7500);
      // net = gross - refunded = 5000 (never double-counts the refund)
      expect(money(customer.totalAmountPaid)).toBe(
        money(customer.grossAmountCollected) - money(customer.totalAmountRefunded),
      );
      expect(customer.paymentBreakdown.pending).toEqual({
        count: 1,
        amount: "3000",
      });
      expect(customer.paymentBreakdown.failed).toEqual({
        count: 1,
        amount: "1500",
      });
      expect(customer.paymentBreakdown.total).toBe(5);
    });

    it("keeps other customers' bookings and payments out of the result", async () => {
      const other = await getCustomerAnalytics("cust-2", NOW);

      expect(other).toMatchObject({
        totalBookings: 2, // b3 Pending, b4 Cancelled
        pendingRequests: 1,
        confirmedBookings: 0,
        completedEvents: 0,
        cancelledBookings: 1,
      });
      expect(money(other.completedBookingAmount)).toBe(0);
      expect(other.paymentBreakdown.received).toEqual({
        count: 1,
        amount: "2000",
      });
      expect(money(other.totalAmountPaid)).toBe(2000);
      expect(other.paymentBreakdown.total).toBe(2);
    });

    it("counts verified captures from outside the month window as all-time paid", async () => {
      const customer = await getCustomerAnalytics("cust-3", NOW);

      // pay-7 7000 + pay-9 900 (2025) + pay-11 1000 (boundary) = 8900
      expect(money(customer.totalAmountPaid)).toBe(8900);
      expect(customer.paymentBreakdown.received.count).toBe(3);
      expect(customer.paymentBreakdown.failed).toEqual({
        count: 1,
        amount: "4000",
      });
      expect(customer.completedEvents).toBe(1);
      expect(money(customer.completedBookingAmount)).toBe(4000);
    });
  });

  describe("manager analytics", () => {
    it("aggregates only this business's bookings and packages", async () => {
      const manager = await getManagerAnalytics("mgr-1", NOW);

      expect(manager).toMatchObject({
        totalPackages: 2, // pkg-1 published, pkg-2 draft (pkg-3 belongs to mgr-2)
        totalBookingRequests: 6, // b1,b2,b3,b4,b5,b8
        confirmedBookings: 1, // b2
        completedEvents: 2, // b1, b5
        completedEventsAwaitingPayment: 1, // b5 is Completed + Unpaid
      });
      // completed booking amount: b1 5000 + b5 4000 (contracted, not received)
      expect(money(manager.completedBookingAmount)).toBe(9000);
      expect(manager.popularPackages).toEqual([
        { name: "Garden Feast", bookings: 4 }, // b1,b2,b5,b8
        { name: "Royal Feast", bookings: 2 }, // b3,b4
      ]);
      expect(manager.popularPackages.map((entry) => entry.name)).not.toContain(
        "Street Grill",
      );
    });

    it("separates received, pending, failed and refunded revenue", async () => {
      const manager = await getManagerAnalytics("mgr-1", NOW);

      // verified Paid: pay-1 5000 + pay-6 2000 + pay-11 1000 = 8000
      // (pay-5 500 is Paid but unverified → excluded)
      expect(manager.successfulTransactions).toEqual({
        count: 3,
        amount: "8000",
      });
      expect(money(manager.totalRevenueReceived)).toBe(8000);
      // pay-2 3000 PendingVerification + pay-10 1000 Initiated
      expect(manager.pendingPayments).toEqual({ count: 2, amount: "4000" });
      // pay-8 4000 Failed
      expect(manager.failedTransactions).toEqual({ count: 1, amount: "4000" });
      // pay-4 2500 Refunded
      expect(manager.refundedTransactions).toEqual({
        count: 1,
        amount: "2500",
      });
      // gross = 8000 + 2500 = 10500; net = gross - refunds = 8000
      expect(money(manager.grossCollected)).toBe(10500);
      expect(money(manager.netRevenueReceived)).toBe(
        money(manager.grossCollected) - money(manager.refundedTransactions.amount),
      );
      expect(money(manager.totalRevenueReceived)).toBe(8000);
    });

    it("groups monthly revenue by verifiedAt and includes the window boundary", async () => {
      const manager = await getManagerAnalytics("mgr-1", NOW);

      expect(manager.monthlyRevenue).toEqual([
        { month: "2026-01", amount: "1000" }, // pay-11 verified exactly at monthStart
        { month: "2026-03", amount: "2000" }, // pay-6
        { month: "2026-11", amount: "5000" }, // pay-1
      ]);
    });

    it("groups booking trends by month with an inclusive lower boundary", async () => {
      const manager = await getManagerAnalytics("mgr-1", NOW);

      // b4 (2025-12-31T23:59:59.999Z) is excluded; b3/b5 sit exactly on the boundary
      expect(manager.bookingTrends).toEqual([
        { month: "2026-01", count: 1 }, // b5
        { month: "2026-03", count: 1 }, // b3
        { month: "2026-06", count: 1 }, // b2
        { month: "2026-11", count: 1 }, // b1
        { month: "2026-12", count: 1 }, // b8
      ]);
      expect(manager.bookingStatusDistribution).toEqual([
        { status: "Cancelled", count: 1 },
        { status: "Completed", count: 2 },
        { status: "Confirmed", count: 1 },
        { status: "Pending", count: 2 },
      ]);
    });

    it("scopes every metric to the authenticated manager", async () => {
      const other = await getManagerAnalytics("mgr-2", NOW);

      expect(other).toMatchObject({
        totalPackages: 1,
        totalBookingRequests: 2, // b6, b7
        confirmedBookings: 0,
        completedEvents: 0,
        completedEventsAwaitingPayment: 0,
      });
      expect(money(other.completedBookingAmount)).toBe(0);
      expect(other.popularPackages).toEqual([
        { name: "Street Grill", bookings: 2 },
      ]);
      expect(other.successfulTransactions).toEqual({
        count: 2,
        amount: "7900", // pay-7 7000 + pay-9 900
      });
      expect(money(other.netRevenueReceived)).toBe(7900);
      expect(other.failedTransactions).toEqual({ count: 1, amount: "1500" });
      // pay-9 verified one millisecond before the window → excluded here only
      expect(other.monthlyRevenue).toEqual([
        { month: "2026-12", amount: "7000" },
      ]);
      expect(other.bookingTrends).toEqual([
        { month: "2026-05", count: 1 },
        { month: "2026-12", count: 1 },
      ]);
    });
  });

  describe("admin analytics", () => {
    it("counts platform totals across roles, packages and bookings", async () => {
      const admin = await getAdminAnalytics(NOW);

      expect(admin).toMatchObject({
        totalCustomers: 3, // cust-1..3
        totalManagers: 2, // mgr-1, mgr-2
        totalPackages: 3,
        totalBookings: 8,
        completedEvents: 2, // b1, b5
      });
      // b1 5000 + b5 4000
      expect(money(admin.completedBookingAmount)).toBe(9000);
      expect(admin.bookingStatusDistribution).toEqual([
        { status: "Cancelled", count: 2 },
        { status: "Completed", count: 2 },
        { status: "Confirmed", count: 1 },
        { status: "Pending", count: 3 },
      ]);
      expect(admin.popularPackages).toEqual([
        { name: "Garden Feast", bookings: 4 },
        { name: "Royal Feast", bookings: 2 },
        { name: "Street Grill", bookings: 2 },
      ]);
      expect(admin.bookingTrends).toEqual([
        { month: "2026-01", count: 1 },
        { month: "2026-03", count: 1 },
        { month: "2026-05", count: 1 },
        { month: "2026-06", count: 1 },
        { month: "2026-11", count: 1 },
        { month: "2026-12", count: 2 },
      ]);
    });

    it("reports received, pending, failed and refunded money without double counting", async () => {
      const admin = await getAdminAnalytics(NOW);

      // verified Paid: pay-1 5000, pay-6 2000, pay-7 7000, pay-9 900, pay-11 1000
      expect(admin.successfulTransactions).toEqual({
        count: 5,
        amount: "15900",
      });
      expect(admin.pendingPayments).toEqual({ count: 2, amount: "4000" });
      expect(admin.failedTransactions).toEqual({ count: 2, amount: "5500" });
      expect(admin.refundedTransactions).toEqual({ count: 1, amount: "2500" });
      // gross = 15900 + 2500 = 18400; net = gross - refunds = 15900
      expect(money(admin.grossCollected)).toBe(18400);
      expect(money(admin.netRevenueReceived)).toBe(
        money(admin.grossCollected) - money(admin.refundedTransactions.amount),
      );
      expect(money(admin.totalRevenueReceived)).toBe(15900);
      // Unpaid, pending, failed and unverified money never reaches revenue:
      // "Paid" totals 16400, but pay-5 (500) is unverified → 15900 received;
      // pay-2/pay-10 (4000 pending) and pay-3/pay-8 (5500 failed) are excluded,
      // and b5's 4000 contracted amount (Completed but Unpaid) is not money.
      expect(admin.paymentStatusDistribution.find((entry) => entry.status === "Paid")).toEqual({
        status: "Paid",
        count: 6,
        amount: "16400",
      });
      expect(money(admin.successfulTransactions.amount)).toBe(15900);
      expect(money(admin.grossCollected)).toBe(
        money(admin.successfulTransactions.amount) +
          money(admin.refundedTransactions.amount),
      );
    });

    it("returns the full payment status distribution", async () => {
      const admin = await getAdminAnalytics(NOW);
      const distribution = buckets(admin.paymentStatusDistribution);

      // 11 seeded payments: 6 Paid, 2 Failed, 2 pending, 1 Refunded
      expect(Object.keys(distribution).sort()).toEqual([
        "Failed",
        "Initiated",
        "Paid",
        "PendingVerification",
        "Refunded",
      ]);
      expect(distribution.Paid).toEqual({ status: "Paid", count: 6, amount: "16400" });
      expect(distribution.Failed).toEqual({
        status: "Failed",
        count: 2,
        amount: "5500",
      });
      expect(distribution.Initiated).toEqual({
        status: "Initiated",
        count: 1,
        amount: "1000",
      });
      expect(distribution.PendingVerification).toEqual({
        status: "PendingVerification",
        count: 1,
        amount: "3000",
      });
      expect(distribution.Refunded).toEqual({
        status: "Refunded",
        count: 1,
        amount: "2500",
      });

      const totalCount = admin.paymentStatusDistribution.reduce(
        (sum, entry) => sum + entry.count,
        0,
      );
      expect(totalCount).toBe(11);
    });

    it("groups monthly revenue with an inclusive lower boundary", async () => {
      const admin = await getAdminAnalytics(NOW);

      expect(admin.monthlyRevenue).toEqual([
        { month: "2026-01", amount: "1000" }, // pay-11 exactly at monthStart
        { month: "2026-03", amount: "2000" }, // pay-6
        { month: "2026-11", amount: "5000" }, // pay-1
        { month: "2026-12", amount: "7000" }, // pay-7
      ]);
      // pay-9 (2025-12-31T23:59:59.999Z) is received all-time but not in the window
      const windowTotal = admin.monthlyRevenue.reduce(
        (sum, entry) => sum + money(entry.amount),
        0,
      );
      expect(windowTotal).toBeLessThan(money(admin.totalRevenueReceived));
      expect(windowTotal).toBe(15000);
    });
  });

  describe("index dependencies", () => {
    it("registers the indexes the analytics pipelines rely on", async () => {
      await initializeIndexes(dbHandle.db);

      const names = async (collection) =>
        (await dbHandle.db.collection(collection).indexes()).map(
          (index) => index.name,
        );

      expect(await names("bookings")).toEqual(
        expect.arrayContaining(["admin_booking_trends"]),
      );
      expect(await names("payments")).toEqual(
        expect.arrayContaining([
          "customer_payment_revenue",
          "manager_payment_revenue",
          "admin_payment_revenue",
        ]),
      );
      expect(await names("users")).toEqual(
        expect.arrayContaining(["admin_user_role_counts"]),
      );
    });

    it("answers scoped lookups from the index instead of scanning the collection", async () => {
      await initializeIndexes(dbHandle.db);

      const plan = await dbHandle.db
        .collection("bookings")
        .find({ customerId: "cust-1" })
        .explain("executionStats");

      const stats = plan.executionStats;
      expect(stats.totalDocsExamined).toBeLessThanOrEqual(4);
      expect(JSON.stringify(plan.queryPlanner.winningPlan)).toContain("IXSCAN");
    });
  });
});
