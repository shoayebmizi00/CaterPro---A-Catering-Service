import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: {
    id: "66f000000000000000000002",
    role: "customer",
  },
  createCheckout: vi.fn(),
  verifyCheckout: vi.fn(),
  processWebhook: vi.fn(),
  constructWebhookEvent: vi.fn(),
}));

vi.mock("../src/middlewares/authentication.js", () => ({
  requireAuth: (request, response, next) => {
    request.authenticatedUser = state.user;
    next();
  },
}));

vi.mock("../src/modules/payments/stripe-payments.service.js", () => ({
  createCustomerStripeCheckout: state.createCheckout,
  verifyCustomerStripeCheckout: state.verifyCheckout,
  processStripeWebhookEvent: state.processWebhook,
}));

vi.mock("../src/modules/payments/stripe-provider.js", () => ({
  constructStripeWebhookEvent: state.constructWebhookEvent,
}));

const { customerPaymentsRouter } =
  await import("../src/modules/payments/payments.routes.js");
const { stripeWebhookController } =
  await import("../src/modules/payments/stripe-payments.controller.js");
const { errorHandler } =
  await import("../src/middlewares/error-handler.js");

const api = express();
api.post("/stripe-webhook", express.raw({ type: "application/json" }), stripeWebhookController);
api.use(express.json());
api.use("/api/v1/payments", customerPaymentsRouter);
api.use(errorHandler);

describe("Stripe payment routes", () => {
  beforeEach(() => {
    state.user.role = "customer";
    state.createCheckout.mockReset();
    state.verifyCheckout.mockReset();
    state.processWebhook.mockReset();
    state.constructWebhookEvent.mockReset();
    state.createCheckout.mockResolvedValue({
      paymentId: "66f000000000000000000501",
      sessionId: "cs_test_example",
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_example",
    });
    state.verifyCheckout.mockResolvedValue({
      paymentStatus: "Paid",
      verified: true,
    });
    state.constructWebhookEvent.mockReturnValue({
      id: "evt_test_example",
      type: "checkout.session.completed",
      data: { object: {} },
    });
  });

  it("allows an authenticated Customer to start checkout", async () => {
    const response = await request(api)
      .post("/api/v1/payments/checkout-session")
      .send({ bookingId: "66f000000000000000000042" })
      .expect(201);

    expect(response.body.data.sessionId).toBe("cs_test_example");
    expect(state.createCheckout).toHaveBeenCalledWith(
      state.user.id,
      "66f000000000000000000042",
    );
  });

  it("rejects client-supplied payment amounts", async () => {
    await request(api)
      .post("/api/v1/payments/checkout-session")
      .send({
        bookingId: "66f000000000000000000042",
        amount: 1,
      })
      .expect(400);

    expect(state.createCheckout).not.toHaveBeenCalled();
  });

  it("prevents Managers from initiating customer payments", async () => {
    state.user.role = "manager";

    const response = await request(api)
      .post("/api/v1/payments/checkout-session")
      .send({ bookingId: "66f000000000000000000042" })
      .expect(403);

    expect(response.body.errors[0].code).toBe("FORBIDDEN");
    expect(state.createCheckout).not.toHaveBeenCalled();
  });

  it("requires a customer-owned Stripe session ID for return verification", async () => {
    await request(api)
      .post("/api/v1/payments/verify-checkout-session")
      .send({ sessionId: "cs_test_example" })
      .expect(200);
    expect(state.verifyCheckout).toHaveBeenCalledWith(
      state.user.id,
      "cs_test_example",
    );

    await request(api)
      .post("/api/v1/payments/verify-checkout-session")
      .send({ sessionId: "cs_test_example", paymentStatus: "Paid" })
      .expect(400);
    expect(state.verifyCheckout).toHaveBeenCalledTimes(1);
  });

  it("passes the unparsed request body and Stripe signature to verification", async () => {
    const response = await request(api)
      .post("/stripe-webhook")
      .set("Content-Type", "application/json")
      .set("Stripe-Signature", "t=1,v1=signature")
      .send('{"type":"checkout.session.completed"}')
      .expect(200);

    expect(state.constructWebhookEvent).toHaveBeenCalledWith(
      expect.any(Buffer),
      "t=1,v1=signature",
    );
    expect(state.processWebhook).toHaveBeenCalledWith(
      expect.objectContaining({ id: "evt_test_example" }),
    );
    expect(response.body.received).toBe(true);
  });
});
