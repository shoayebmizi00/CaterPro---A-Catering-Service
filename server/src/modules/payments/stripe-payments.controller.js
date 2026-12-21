import { sendError, sendSuccess } from "../../utils/api-response.js";
import { AppError } from "../../utils/app-error.js";
import {
  createCustomerStripeCheckout,
  processStripeWebhookEvent,
  verifyCustomerStripeCheckout,
} from "./stripe-payments.service.js";
import { constructStripeWebhookEvent } from "./stripe-provider.js";

export async function createStripeCheckoutController(request, response) {
  const result = await createCustomerStripeCheckout(
    request.authenticatedUser.id,
    request.validated.body.bookingId,
  );
  sendSuccess(response, 201, "Stripe Checkout session created.", result);
}

export async function verifyStripeCheckoutController(request, response) {
  const result = await verifyCustomerStripeCheckout(
    request.authenticatedUser.id,
    request.validated.body.sessionId,
  );
  sendSuccess(response, 200, "Stripe payment status retrieved.", result);
}

export async function stripeWebhookController(request, response) {
  try {
    const event = constructStripeWebhookEvent(
      request.body,
      request.get("stripe-signature"),
    );
    await processStripeWebhookEvent(event);
    response.status(200).json({ received: true });
  } catch (error) {
    if (error instanceof AppError && error.code === "INVALID_GATEWAY_CALLBACK") {
      sendError(response, 400, error.message, [
        { code: error.code, message: error.message },
      ]);
      return;
    }
    throw error;
  }
}
