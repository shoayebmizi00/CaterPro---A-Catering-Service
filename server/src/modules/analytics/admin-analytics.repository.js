import { getCollection } from "../../database/connection.js";
import { listRecentAdminActivity } from "../admin/audit.repository.js";
import {
  amountString,
  monthWindow,
  paymentSummaryStages,
  verifiedPaidMatch,
} from "./payment-metrics.js";

function countValue(rows) {
  return rows?.[0]?.count ?? 0;
}

export async function getAdminAnalytics(now = new Date()) {
  const monthStart = monthWindow(now);
  const [userResults, packageResults, bookingResults, paymentResults, activity] =
    await Promise.all([
      getCollection("users")
        .aggregate([
          {
            $facet: {
              customers: [
                { $match: { role: "customer" } },
                { $count: "count" },
              ],
              managers: [
                { $match: { role: "manager" } },
                { $count: "count" },
              ],
            },
          },
        ])
        .toArray(),
      getCollection("packages").aggregate([{ $count: "count" }]).toArray(),
      getCollection("bookings")
        .aggregate([
          {
            $facet: {
              summary: [
                {
                  $group: {
                    _id: null,
                    totalBookings: { $sum: 1 },
                    completedEvents: {
                      $sum: {
                        $cond: [
                          { $eq: ["$bookingStatus", "Completed"] },
                          1,
                          0,
                        ],
                      },
                    },
                    completedBookingAmount: {
                      $sum: {
                        $cond: [
                          { $eq: ["$bookingStatus", "Completed"] },
                          "$totalAmount",
                          0,
                        ],
                      },
                    },
                  },
                },
              ],
              bookingTrends: [
                { $match: { createdAt: { $gte: monthStart } } },
                {
                  $group: {
                    _id: {
                      $dateToString: {
                        format: "%Y-%m",
                        date: "$createdAt",
                        timezone: "UTC",
                      },
                    },
                    count: { $sum: 1 },
                  },
                },
                { $sort: { _id: 1 } },
              ],
              bookingStatusDistribution: [
                { $group: { _id: "$bookingStatus", count: { $sum: 1 } } },
                { $sort: { _id: 1 } },
              ],
              popularPackages: [
                {
                  $group: {
                    _id: "$packageSnapshot.name",
                    bookings: { $sum: 1 },
                  },
                },
                { $sort: { bookings: -1, _id: 1 } },
                { $limit: 5 },
              ],
            },
          },
        ])
        .toArray(),
      getCollection("payments")
        .aggregate([
          {
            $facet: {
              summary: paymentSummaryStages(),
              paymentStatusDistribution: [
                {
                  $group: {
                    _id: "$paymentStatus",
                    count: { $sum: 1 },
                    amount: { $sum: "$amount" },
                  },
                },
                { $sort: { _id: 1 } },
              ],
              monthlyRevenue: [
                {
                  $match: {
                    ...verifiedPaidMatch(),
                    verifiedAt: { $gte: monthStart },
                  },
                },
                {
                  $group: {
                    _id: {
                      $dateToString: {
                        format: "%Y-%m",
                        date: "$verifiedAt",
                        timezone: "UTC",
                      },
                    },
                    amount: { $sum: "$amount" },
                  },
                },
                { $sort: { _id: 1 } },
              ],
            },
          },
        ])
        .toArray(),
      listRecentAdminActivity(10),
    ]);

  const users = userResults[0] ?? {};
  const bookings = bookingResults[0] ?? {};
  const payments = paymentResults[0] ?? {};
  const bookingSummary = bookings.summary?.[0] ?? {};
  const summary = (payments.summary ?? [])[0] ?? {};

  return {
    totalCustomers: countValue(users.customers),
    totalManagers: countValue(users.managers),
    totalPackages: countValue(packageResults),
    totalBookings: bookingSummary.totalBookings ?? 0,
    completedEvents: bookingSummary.completedEvents ?? 0,
    completedBookingAmount: amountString(bookingSummary.completedBookingAmount),
    // net = gross - refunds, computed by the pipeline (payment-metrics.js)
    totalRevenueReceived: amountString(summary.netRevenueReceived),
    netRevenueReceived: amountString(summary.netRevenueReceived),
    grossCollected: amountString(summary.grossAmount),
    refundedTransactions: {
      count: summary.refundedCount ?? 0,
      amount: amountString(summary.refundedAmount),
    },
    pendingPayments: {
      count: summary.pendingCount ?? 0,
      amount: amountString(summary.pendingAmount),
    },
    failedTransactions: {
      count: summary.failedCount ?? 0,
      amount: amountString(summary.failedAmount),
    },
    successfulTransactions: {
      count: summary.receivedCount ?? 0,
      amount: amountString(summary.receivedAmount),
    },
    paymentStatusDistribution: (payments.paymentStatusDistribution ?? []).map(
      (entry) => ({
        status: entry._id ?? "Unknown",
        count: entry.count,
        amount: amountString(entry.amount),
      }),
    ),
    monthlyRevenue: (payments.monthlyRevenue ?? []).map((entry) => ({
      month: entry._id,
      amount: amountString(entry.amount),
    })),
    bookingTrends: (bookings.bookingTrends ?? []).map((entry) => ({
      month: entry._id,
      count: entry.count,
    })),
    bookingStatusDistribution: (bookings.bookingStatusDistribution ?? []).map(
      (entry) => ({ status: entry._id, count: entry.count }),
    ),
    popularPackages: (bookings.popularPackages ?? []).map((entry) => ({
      name: entry._id ?? "Unnamed package",
      bookings: entry.bookings,
    })),
    recentActivity: activity,
  };
}
