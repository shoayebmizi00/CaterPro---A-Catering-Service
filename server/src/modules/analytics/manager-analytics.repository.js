import { getCollection } from "../../database/connection.js";

const pendingPaymentStatuses = ["Initiated", "PendingVerification"];
const failedPaymentStatuses = ["Failed", "Cancelled", "Expired"];

function amountString(value) {
  return value?.toString?.() ?? "0.00";
}

function monthWindow(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
}

export async function getManagerAnalytics(managerId, now = new Date()) {
  const monthStart = monthWindow(now);
  const [packageCount, bookingResults, paymentResults] = await Promise.all([
    getCollection("packages").countDocuments({
      managerId,
      publicationStatus: { $ne: "archived" },
      isActive: { $ne: false },
    }),
    getCollection("bookings")
      .aggregate([
        { $match: { managerId } },
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  totalBookingRequests: { $sum: 1 },
                  confirmedBookings: {
                    $sum: {
                      $cond: [{ $eq: ["$bookingStatus", "Confirmed"] }, 1, 0],
                    },
                  },
                  completedEvents: {
                    $sum: {
                      $cond: [{ $eq: ["$bookingStatus", "Completed"] }, 1, 0],
                    },
                  },
                  completedEventsAwaitingPayment: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $eq: ["$bookingStatus", "Completed"] },
                            { $eq: ["$paymentStatus", "Unpaid"] },
                          ],
                        },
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
        { $match: { managerId } },
        {
          $lookup: {
            from: "bookings",
            let: { paymentBookingId: "$bookingId" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$_id", "$$paymentBookingId"] },
                      { $eq: ["$managerId", { $literal: managerId }] },
                    ],
                  },
                },
              },
              { $project: { _id: 1 } },
            ],
            as: "booking",
          },
        },
        { $match: { "booking.0": { $exists: true } } },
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
            pending: [
              { $match: { paymentStatus: { $in: pendingPaymentStatuses } } },
              {
                $group: {
                  _id: null,
                  count: { $sum: 1 },
                  amount: { $sum: "$amount" },
                },
              },
            ],
            failed: [
              { $match: { paymentStatus: { $in: failedPaymentStatuses } } },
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
  ]);

  const bookings = bookingResults[0] ?? {};
  const bookingSummary = bookings.summary?.[0] ?? {};
  const payments = paymentResults[0] ?? {};
  const received = payments.received?.[0] ?? {};
  const pending = payments.pending?.[0] ?? {};
  const failed = payments.failed?.[0] ?? {};

  return {
    totalPackages: packageCount,
    totalBookingRequests: bookingSummary.totalBookingRequests ?? 0,
    confirmedBookings: bookingSummary.confirmedBookings ?? 0,
    completedEvents: bookingSummary.completedEvents ?? 0,
    completedEventsAwaitingPayment:
      bookingSummary.completedEventsAwaitingPayment ?? 0,
    totalRevenueReceived: amountString(received.amount),
    successfulTransactions: {
      count: received.count ?? 0,
      amount: amountString(received.amount),
    },
    pendingPayments: {
      count: pending.count ?? 0,
      amount: amountString(pending.amount),
    },
    failedTransactions: {
      count: failed.count ?? 0,
      amount: amountString(failed.amount),
    },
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
  };
}
