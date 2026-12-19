import { createNotificationEvent } from "../../services/notifications.js";

/**
 * Emits persistent notifications after a verified payment outcome.
 *
 * This function is the integration point for the server-side gateway callback.
 * Callers must only invoke it after provider verification has established the
 * payment status, and should pass the same paymentId on retries so the
 * notification dedupe keys prevent duplicates.
 */
export async function createPaymentOutcomeNotifications(
  {
    paymentId,
    customerId,
    managerId,
    paymentStatus,
    amount,
    currency,
    packageName,
  },
  session,
) {
  const successful = paymentStatus === "Paid";
  if (!successful && paymentStatus !== "Failed") {
    return [];
  }

  const safePackageName = packageName || "catering";
  const safeAmount = `${amount ?? ""} ${currency ?? ""}`.trim();
  const notifications = [];

  notifications.push(
    await createNotificationEvent(
      {
        userId: customerId,
        type: successful ? "PAYMENT_SUCCESSFUL" : "PAYMENT_FAILED",
        title: successful ? "Payment successful" : "Payment failed",
        message: successful
          ? `Your payment${safeAmount ? ` of ${safeAmount}` : ""} for ${safePackageName} was confirmed.`
          : `Your payment for ${safePackageName} could not be confirmed. You can try again from the completed booking.`,
        paymentId,
      },
      session,
    ),
  );

  if (successful && managerId) {
    notifications.push(
      await createNotificationEvent(
        {
          userId: String(managerId),
          type: "PAYMENT_RECEIVED",
          title: "Payment received",
          message: `Payment${safeAmount ? ` of ${safeAmount}` : ""} for ${safePackageName} was confirmed.`,
          paymentId,
        },
        session,
      ),
    );
  }

  notifications.push(
    await createNotificationEvent(
      {
        recipientRole: "admin",
        type: successful ? "PAYMENT_RECEIVED" : "PAYMENT_FAILED",
        title: successful ? "Payment received" : "Payment failed",
        message: successful
          ? `A payment${safeAmount ? ` of ${safeAmount}` : ""} for ${safePackageName} was confirmed.`
          : `A payment for ${safePackageName} failed verification.`,
        paymentId,
      },
      session,
    ),
  );

  return notifications;
}
