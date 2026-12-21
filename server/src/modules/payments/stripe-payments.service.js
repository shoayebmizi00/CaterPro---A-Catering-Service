import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import {
  findCustomerBookingForPayment,
  findCustomerStripePaymentBySession,
  findStripePaymentById,
  reserveStripePayment,
  saveStripeCheckoutSession,
  setStripePaymentStatus,
  settleStripePayment,
} from "./payments.repository.js";
import {
  assertStripePaymentsConfigured,
  createStripeCheckoutSession,
  retrieveStripeCheckoutSession,
} from "./stripe-provider.js";
import { toStripeMinorUnits } from "./stripe-amount.js";
import { assertStripeSessionMatchesPayment } from "./stripe-session-validation.js";

function makeReturnUrls(bookingId) {
  const origin = env.CLIENT_ORIGINS[0];
  if (!origin) {
    throw new AppError(
      503,
      "GATEWAY_CONFIGURATION_REQUIRED",
      "A frontend origin is required to start Stripe Checkout.",
    );
  }

  const bookingPath = `/dashboard/customer/bookings/${encodeURIComponent(bookingId)}`;
  return {
    success_url: `${origin}${bookingPath}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${bookingPath}?payment=cancelled`,
  };
}

export async function createCustomerStripeCheckout(customerId, bookingId) {
  assertStripePaymentsConfigured();
  const booking = await findCustomerBookingForPayment(customerId, bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "Booking not found.");
  }
  if (
    booking.bookingStatus !== "Completed" ||
    booking.paymentStatus !== "Unpaid"
  ) {
    throw new AppError(
      booking.paymentStatus === "Paid" ? 409 : 422,
      booking.paymentStatus === "Paid"
        ? "PAYMENT_ALREADY_PAID"
        : "PAYMENT_NOT_ELIGIBLE",
      booking.paymentStatus === "Paid"
        ? "This booking has already been paid."
        : "Only completed, unpaid bookings are eligible for payment.",
    );
  }
  if (String(booking.currency).toUpperCase() !== "BDT") {
    throw new AppError(
      422,
      "PAYMENT_CURRENCY_MISMATCH",
      "Stripe Checkout currently supports BDT booking payments only.",
    );
  }

  const amount = toStripeMinorUnits(booking.totalAmount);
  const payment = await reserveStripePayment(booking, customerId);
  if (payment.paymentStatus === "Paid") {
    throw new AppError(
      409,
      "PAYMENT_ALREADY_PAID",
      "This booking has already been paid.",
    );
  }
  if (
    payment.customerId !== customerId ||
    String(payment.bookingId) !== String(booking._id) ||
    toStripeMinorUnits(payment.amount) !== amount
  ) {
    throw new AppError(
      409,
      "DUPLICATE_PAYMENT_SESSION",
      "The existing payment record does not match this booking.",
    );
  }

  const metadata = {
    paymentId: String(payment._id),
    bookingId: String(booking._id),
    transactionId: payment.transactionId,
  };
  const parameters = {
    mode: "payment",
    payment_method_types: ["card"],
    integration_identifier: "caterpro_express_checkout",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "bdt",
          unit_amount: amount,
          product_data: {
            name: `CaterPro — ${booking.packageSnapshot.name}`,
            description: `${booking.guestCount} guests · ${String(booking._id).slice(-8)}`,
          },
        },
      },
    ],
    metadata,
    payment_intent_data: { metadata },
    ...makeReturnUrls(String(booking._id)),
  };

  let checkoutSession;
  try {
    checkoutSession = await createStripeCheckoutSession(
      parameters,
      `caterpro-${payment.transactionId}`,
    );
  } catch (error) {
    if (error instanceof AppError) throw error;
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Stripe Checkout session creation failed",
    );
    throw new AppError(
      502,
      "GATEWAY_UNAVAILABLE",
      "Stripe Checkout is temporarily unavailable. Please try again.",
    );
  }

  let checkoutUrl;
  try {
    checkoutUrl = new URL(checkoutSession?.url);
  } catch {
    throw new AppError(
      502,
      "GATEWAY_RESPONSE_INVALID",
      "Stripe returned an invalid Checkout session.",
    );
  }
  if (
    !checkoutSession.id ||
    checkoutUrl.protocol !== "https:" ||
    checkoutUrl.hostname !== "checkout.stripe.com"
  ) {
    throw new AppError(
      502,
      "GATEWAY_RESPONSE_INVALID",
      "Stripe returned an invalid Checkout session.",
    );
  }

  await saveStripeCheckoutSession(String(payment._id), checkoutSession);
  return {
    paymentId: String(payment._id),
    sessionId: checkoutSession.id,
    checkoutUrl: checkoutUrl.toString(),
  };
}

export async function verifyCustomerStripeCheckout(customerId, sessionId) {
  const payment = await findCustomerStripePaymentBySession(
    customerId,
    sessionId,
  );
  if (!payment) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
  }

  let checkoutSession;
  try {
    checkoutSession = await retrieveStripeCheckoutSession(sessionId);
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Stripe Checkout session verification failed",
    );
    throw new AppError(
      502,
      "GATEWAY_UNAVAILABLE",
      "Stripe could not verify this Checkout session. Please try again.",
    );
  }

  assertStripeSessionMatchesPayment(payment, checkoutSession);
  if (
    checkoutSession.status === "complete" &&
    checkoutSession.payment_status === "paid"
  ) {
    return settleStripePayment(String(payment._id), checkoutSession, {
      verificationSource: "stripe-session-retrieval",
    });
  }
  if (checkoutSession.status === "expired") {
    return setStripePaymentStatus(
      String(payment._id),
      checkoutSession,
      "Expired",
    );
  }
  if (checkoutSession.status === "complete") {
    return setStripePaymentStatus(
      String(payment._id),
      checkoutSession,
      "PendingVerification",
    );
  }

  return {
    paymentStatus: payment.paymentStatus,
    verified: Boolean(payment.verification?.verified),
  };
}

export async function processStripeWebhookEvent(event) {
  const supportedEvents = new Set([
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "checkout.session.expired",
  ]);
  if (!supportedEvents.has(event?.type)) return { processed: false };

  const checkoutSession = event.data?.object;
  const paymentId = checkoutSession?.metadata?.paymentId;
  if (!/^[a-f\d]{24}$/i.test(paymentId ?? "")) {
    logger.warn(
      { eventType: event.type },
      "Ignoring Stripe Checkout event without a valid payment reference",
    );
    return { processed: false };
  }

  const payment = await findStripePaymentById(paymentId);
  if (!payment) {
    logger.warn(
      { eventType: event.type },
      "Ignoring Stripe Checkout event for an unknown payment",
    );
    return { processed: false };
  }
  assertStripeSessionMatchesPayment(payment, checkoutSession);

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    if (
      checkoutSession.status === "complete" &&
      checkoutSession.payment_status === "paid"
    ) {
      return settleStripePayment(paymentId, checkoutSession, {
        eventId: event.id,
        verificationSource: "stripe-webhook",
      });
    }
    return setStripePaymentStatus(
      paymentId,
      checkoutSession,
      "PendingVerification",
      event.id,
    );
  }

  return setStripePaymentStatus(
    paymentId,
    checkoutSession,
    event.type === "checkout.session.expired" ? "Expired" : "Failed",
    event.id,
  );
}
