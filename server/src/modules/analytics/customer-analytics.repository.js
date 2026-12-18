import { getCollection } from "../../database/connection.js";
import { serializeBooking } from "../bookings/bookings.repository.js";
import {
  amountString,
  paymentSummaryStages,
} from "./payment-metrics.js";

const confirmedBookingStatuses = ["Confirmed", "Preparation", "In Progress"];

/**
 * Customer statistics, scoped to the authenticated customer.
 *
 * Both aggregations start with an equality $match so MongoDB can walk the
 * customer_payment_revenue / customer_booking_status indexes instead of
 * scanning the collections. All money buckets come from one $group
 * (see payment-metrics.js) — no documents are pulled into Node.js.
 */
export async function getCustomerAnalytics(customerId) {
  const [bookingResults, paymentResults] = await Promise.all([
    getCollection("bookings")
      .aggregate([
        { $match: { customerId } },
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  totalBookings: { $sum: 1 },
                  pendingRequests: {
                    $sum: {
                      $cond: [{ $eq: ["$bookingStatus", "Pending"] }, 1, 0],
                    },
                  },
                  confirmedBookings: {
                    $sum: {
                      $cond: [
                        { $in: ["$bookingStatus", confirmedBookingStatuses] },
                        1,
                        0,
                      ],
                    },
                  },
                  completedEvents: {
                    $sum: {
                      $cond: [{ $eq: ["$bookingStatus", "Completed"] }, 1, 0],
                    },
                  },
                  cancelledBookings: {
                    $sum: {
                      $cond: [{ $eq: ["$bookingStatus", "Cancelled"] }, 1, 0],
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
            recentBookings: [
              { $sort: { createdAt: -1, _id: -1 } },
              { $limit: 5 },
            ],
          },
        },
      ])
      .toArray(),
    getCollection("payments")
      .aggregate([
        { $match: { customerId } },
        { $facet: { summary: paymentSummaryStages() } },
      ])
      .toArray(),
  ]);

  const facet = bookingResults[0] ?? {};
  const summary = facet.summary?.[0] ?? {};
  const payments = (paymentResults[0]?.summary ?? [])[0] ?? {};

  return {
    totalBookings: summary.totalBookings ?? 0,
    pendingRequests: summary.pendingRequests ?? 0,
    confirmedBookings: summary.confirmedBookings ?? 0,
    completedEvents: summary.completedEvents ?? 0,
    cancelledBookings: summary.cancelledBookings ?? 0,
    completedBookingAmount: amountString(summary.completedBookingAmount),
    // net = gross - refunds, computed by the pipeline (payment-metrics.js)
    totalAmountPaid: amountString(payments.netRevenueReceived),
    grossAmountCollected: amountString(payments.grossAmount),
    totalAmountRefunded: amountString(payments.refundedAmount),
    paymentBreakdown: {
      received: {
        count: payments.receivedCount ?? 0,
        amount: amountString(payments.receivedAmount),
      },
      refunded: {
        count: payments.refundedCount ?? 0,
        amount: amountString(payments.refundedAmount),
      },
      pending: {
        count: payments.pendingCount ?? 0,
        amount: amountString(payments.pendingAmount),
      },
      failed: {
        count: payments.failedCount ?? 0,
        amount: amountString(payments.failedAmount),
      },
      total: payments.totalCount ?? 0,
    },
    recentBookings: (facet.recentBookings ?? []).map(serializeBooking),
  };
}
