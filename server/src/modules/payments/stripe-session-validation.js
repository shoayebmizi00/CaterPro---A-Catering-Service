import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";

export function assertStripeSessionMatchesPayment(payment, checkoutSession) {
  const expectedLiveMode = env.STRIPE_SECRET_KEY?.includes("_live_");
  if (
    checkoutSession?.object !== "checkout.session" ||
    checkoutSession.mode !== "payment" ||
    typeof checkoutSession.livemode !== "boolean" ||
    (expectedLiveMode !== undefined &&
      checkoutSession.livemode !== expectedLiveMode) ||
    !checkoutSession.id ||
    checkoutSession.metadata?.paymentId !== String(payment._id) ||
    checkoutSession.metadata?.bookingId !== String(payment.bookingId) ||
    checkoutSession.metadata?.transactionId !== payment.transactionId ||
    (payment.stripeSessionId &&
      payment.stripeSessionId !== checkoutSession.id)
  ) {
    throw new AppError(
      422,
      "PAYMENT_VERIFICATION_FAILED",
      "Stripe checkout details do not match the recorded payment.",
    );
  }
}
