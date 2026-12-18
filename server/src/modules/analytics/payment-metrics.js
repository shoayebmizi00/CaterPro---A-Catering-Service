/**
 * Shared financial metric building blocks for the analytics repositories.
 *
 * Payment buckets (single status field per payment document):
 * - received: Paid AND gateway-verified → funds actually held
 * - refunded: Refunded → funds returned to the customer
 * - pending:  Initiated | PendingVerification
 * - failed:   Failed | Cancelled | Expired
 *
 * Revenue math (see docs/analytics.md):
 *   grossCollected = received + refunded
 *   netRevenue     = grossCollected - refunded = received
 *
 * Refunds therefore reduce net revenue exactly once, and an unpaid, pending or
 * failed booking is never counted as received revenue.
 */
export const pendingPaymentStatuses = ["Initiated", "PendingVerification"];
export const failedPaymentStatuses = ["Failed", "Cancelled", "Expired"];
export const refundedPaymentStatuses = ["Refunded"];

export function amountString(value) {
  return value?.toString?.() ?? "0.00";
}

/** Inclusive 12-month window: the first day of the month 11 months before now. */
export function monthWindow(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
}

export function isVerifiedPaid() {
  return {
    $and: [
      { $eq: ["$paymentStatus", "Paid"] },
      { $eq: ["$verification.verified", true] },
    ],
  };
}

/** Query-language twin of isVerifiedPaid(), for $match stages. */
export function verifiedPaidMatch() {
  return { paymentStatus: "Paid", "verification.verified": true };
}

export function isStatus(statuses) {
  return { $in: ["$paymentStatus", statuses] };
}

/**
 * One-pass payment summary used by every analytics endpoint.
 *
 * Stage 1 ($group) buckets each payment exactly once:
 *   received | refunded | pending | failed  (count + amount)
 *   grossAmount = received + refunded       (every capture ever verified)
 * Stage 2 ($project) applies the refund formula inside MongoDB so money keeps
 * its decimal precision:
 *   netRevenueReceived = grossAmount - refundedAmount
 */
export function paymentSummaryStages() {
  return [
    {
      $group: {
        _id: null,
        receivedCount: { $sum: { $cond: [isVerifiedPaid(), 1, 0] } },
        receivedAmount: { $sum: { $cond: [isVerifiedPaid(), "$amount", 0] } },
        refundedCount: {
          $sum: { $cond: [isStatus(refundedPaymentStatuses), 1, 0] },
        },
        refundedAmount: {
          $sum: { $cond: [isStatus(refundedPaymentStatuses), "$amount", 0] },
        },
        pendingCount: { $sum: { $cond: [isStatus(pendingPaymentStatuses), 1, 0] } },
        pendingAmount: {
          $sum: { $cond: [isStatus(pendingPaymentStatuses), "$amount", 0] },
        },
        failedCount: { $sum: { $cond: [isStatus(failedPaymentStatuses), 1, 0] } },
        failedAmount: {
          $sum: { $cond: [isStatus(failedPaymentStatuses), "$amount", 0] },
        },
        grossAmount: {
          $sum: {
            $add: [
              { $cond: [isVerifiedPaid(), "$amount", 0] },
              { $cond: [isStatus(refundedPaymentStatuses), "$amount", 0] },
            ],
          },
        },
        totalCount: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        receivedCount: 1,
        receivedAmount: 1,
        refundedCount: 1,
        refundedAmount: 1,
        pendingCount: 1,
        pendingAmount: 1,
        failedCount: 1,
        failedAmount: 1,
        grossAmount: 1,
        totalCount: 1,
        netRevenueReceived: { $subtract: ["$grossAmount", "$refundedAmount"] },
      },
    },
  ];
}
