import { getCollection } from "../../database/connection.js";
import {
  amountString,
  monthWindow,
  paymentSummaryStages,
  verifiedPaidMatch,
} from "./payment-metrics.js";

/**
 * Manager revenue is scoped to payments that (a) carry this managerId and
 * (b) still resolve to a booking owned by this manager, so a mis-attributed
 * payment can never inflate a business's revenue.
 */
function scopedPaymentsPipeline(managerId) {
  return [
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
  ];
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
        ...scopedPaymentsPipeline(managerId),
        {
          $facet: {
            summary: paymentSummaryStages(),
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
  ]);

  const bookings = bookingResults[0] ?? {};
  const bookingSummary = bookings.summary?.[0] ?? {};
  const payments = (paymentResults[0]?.summary ?? [])[0] ?? {};
  const receivedAmount = payments.receivedAmount;
  const refundedAmount = payments.refundedAmount;
  const monthlyRevenue = (paymentResults[0]?.monthlyRevenue ?? []).map(
    (entry) => ({ month: entry._id, amount: amountString(entry.amount) }),
  );

  return {
    totalPackages: packageCount,
    totalBookingRequests: bookingSummary.totalBookingRequests ?? 0,
    confirmedBookings: bookingSummary.confirmedBookings ?? 0,
    completedEvents: bookingSummary.completedEvents ?? 0,
    completedEventsAwaitingPayment:
      bookingSummary.completedEventsAwaitingPayment ?? 0,
    completedBookingAmount: amountString(bookingSummary.completedBookingAmount),
    totalRevenueReceived: amountString(payments.netRevenueReceived),
    netRevenueReceived: amountString(payments.netRevenueReceived),
    grossCollected: amountString(payments.grossAmount),
    refundedTransactions: {
      count: payments.refundedCount ?? 0,
      amount: amountString(refundedAmount),
    },
    successfulTransactions: {
      count: payments.receivedCount ?? 0,
      amount: amountString(receivedAmount),
    },
    pendingPayments: {
      count: payments.pendingCount ?? 0,
      amount: amountString(payments.pendingAmount),
    },
    failedTransactions: {
      count: payments.failedCount ?? 0,
      amount: amountString(payments.failedAmount),
    },
    monthlyRevenue,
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
