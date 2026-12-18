import { getCollection } from "../../database/connection.js";
import { listRecentAdminActivity } from "../admin/audit.repository.js";

function amountString(value) {
  return value?.toString?.() ?? "0.00";
}

function countValue(rows) {
  return rows?.[0]?.count ?? 0;
}

function monthWindow(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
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
      getCollection("packages")
        .aggregate([{ $count: "count" }])
        .toArray(),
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
              received: [
                {
                  $match: {
                    paymentStatus: "Paid",
                    "verification.verified": true,
                  },
                },
                {
                  $group: {
                    _id: null,
                    count: { $sum: 1 },
                    amount: { $sum: "$amount" },
                  },
                },
              ],
              monthlyRevenue: [
                {
                  $match: {
                    paymentStatus: "Paid",
                    "verification.verified": true,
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
  const received = payments.received?.[0] ?? {};

  return {
    totalCustomers: countValue(users.customers),
    totalManagers: countValue(users.managers),
    totalPackages: countValue(packageResults),
    totalBookings: bookingSummary.totalBookings ?? 0,
    completedEvents: bookingSummary.completedEvents ?? 0,
    totalRevenueReceived: amountString(received.amount),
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
