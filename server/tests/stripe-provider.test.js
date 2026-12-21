import Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";

vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_caterpro_fixture");
vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_caterpro_fixture");

const { constructStripeWebhookEvent } =
  await import("../src/modules/payments/stripe-provider.js");

const stripe = new Stripe("sk_test_caterpro_fixture");
const webhookSecret = "whsec_caterpro_fixture";

describe("Stripe webhook signature verification", () => {
  it("accepts a valid signature over the exact raw payload", () => {
    const payload = JSON.stringify({
      id: "evt_test_caterpro",
      object: "event",
      type: "checkout.session.completed",
      data: { object: { object: "checkout.session" } },
    });
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });

    expect(
      constructStripeWebhookEvent(Buffer.from(payload), signature),
    ).toMatchObject({
      id: "evt_test_caterpro",
      type: "checkout.session.completed",
    });
  });

  it("rejects a missing or invalid signature without parsing JSON as trusted", () => {
    const payload = Buffer.from('{"id":"evt_tampered"}');

    expect(() => constructStripeWebhookEvent(payload, "invalid")).toThrow(
      "The Stripe webhook signature is invalid.",
    );
    expect(() => constructStripeWebhookEvent(payload, undefined)).toThrow(
      "The Stripe webhook request is malformed.",
    );
  });
});
