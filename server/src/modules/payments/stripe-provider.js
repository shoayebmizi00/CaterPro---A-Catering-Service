import Stripe from "stripe";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";

let stripeClient;

function getStripeClient() {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(
      503,
      "GATEWAY_CONFIGURATION_REQUIRED",
      "Stripe payment processing is not configured.",
    );
  }

  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY, {
      timeout: env.STRIPE_TIMEOUT_MS,
      maxNetworkRetries: 2,
      appInfo: { name: "CaterPro" },
    });
  }
  return stripeClient;
}

export function assertStripePaymentsConfigured() {
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError(
      503,
      "GATEWAY_CONFIGURATION_REQUIRED",
      "Stripe Checkout and webhook verification are not fully configured.",
    );
  }
}

export function createStripeCheckoutSession(parameters, idempotencyKey) {
  return getStripeClient().checkout.sessions.create(parameters, {
    idempotencyKey,
  });
}

export function retrieveStripeCheckoutSession(sessionId) {
  return getStripeClient().checkout.sessions.retrieve(sessionId);
}

export function constructStripeWebhookEvent(rawBody, signature) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError(
      503,
      "GATEWAY_CONFIGURATION_REQUIRED",
      "Stripe webhook verification is not configured.",
    );
  }

  if (!Buffer.isBuffer(rawBody) || !signature) {
    throw new AppError(
      400,
      "INVALID_GATEWAY_CALLBACK",
      "The Stripe webhook request is malformed.",
    );
  }

  const stripe = getStripeClient();
  try {
    return stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new AppError(
      400,
      "INVALID_GATEWAY_CALLBACK",
      "The Stripe webhook signature is invalid.",
    );
  }
}
