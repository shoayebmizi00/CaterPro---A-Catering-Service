import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findCustomerBookingForPayment: vi.fn(),
  findCustomerStripePaymentBySession: vi.fn(),
  findStripePaymentById: vi.fn(),
  reserveStripePayment: vi.fn(),
  saveStripeCheckoutSession: vi.fn(),
  setStripePaymentStatus: vi.fn(),
  settleStripePayment: vi.fn(),
  assertStripePaymentsConfigured: vi.fn(),
  createStripeCheckoutSession: vi.fn(),
  retrieveStripeCheckoutSession: vi.fn(),
}));

vi.mock("../src/modules/payments/payments.repository.js", () => mocks);
vi.mock("../src/modules/payments/stripe-provider.js", () => ({
  assertStripePaymentsConfigured: mocks.assertStripePaymentsConfigured,
  createStripeCheckoutSession: mocks.createStripeCheckoutSession,
  retrieveStripeCheckoutSession: mocks.retrieveStripeCheckoutSession,
}));

const {
  createCustomerStripeCheckout,
  processStripeWebhookEvent,
  verifyCustomerStripeCheckout,
} = await import("../src/modules/payments/stripe-payments.service.js");

const customerId = "66f000000000000000000002";
const bookingId = "66f000000000000000000042";
const paymentId = "66f000000000000000000501";
const sessionId = "cs_test_caterpro123";
const payment = {
  _id: paymentId,
  transactionId: "transaction-123",
  bookingId,
  customerId,
  amount: "60000.00",
  currency: "BDT",
  provider: "Stripe",
  paymentStatus: "Initiated",
  verification: { verified: false },
};
const booking = {
  _id: bookingId,
  managerId: "manager-123",
  bookingStatus: "Completed",
  paymentStatus: "Unpaid",
  totalAmount: "60000.00",
  currency: "BDT",
  guestCount: 50,
  packageSnapshot: { name: "Royal Feast" },
};
const checkoutSession = {
  object: "checkout.session",
  mode: "payment",
  livemode: false,
  id: sessionId,
  url: `https://checkout.stripe.com/c/pay/${sessionId}`,
  status: "open",
  payment_status: "unpaid",
  metadata: {
    paymentId,
    bookingId,
    transactionId: payment.transactionId,
  },
};

describe("Stripe payment service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.findCustomerBookingForPayment.mockResolvedValue(booking);
    mocks.reserveStripePayment.mockResolvedValue(payment);
    mocks.createStripeCheckoutSession.mockResolvedValue(checkoutSession);
    mocks.saveStripeCheckoutSession.mockResolvedValue(undefined);
    mocks.findCustomerStripePaymentBySession.mockResolvedValue(payment);
    mocks.retrieveStripeCheckoutSession.mockResolvedValue(checkoutSession);
    mocks.settleStripePayment.mockResolvedValue({
      paymentStatus: "Paid",
      verified: true,
    });
    mocks.setStripePaymentStatus.mockResolvedValue({
      paymentStatus: "PendingVerification",
      verified: false,
    });
  });

  it("creates a full-amount Stripe session from the stored completed booking", async () => {
    const result = await createCustomerStripeCheckout(customerId, bookingId);

    expect(result).toEqual({
      paymentId,
      sessionId,
      checkoutUrl: checkoutSession.url,
    });
    expect(mocks.createStripeCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "payment",
        line_items: [
          expect.objectContaining({
            price_data: expect.objectContaining({
              currency: "bdt",
              unit_amount: 6_000_000,
            }),
          }),
        ],
        metadata: expect.objectContaining({
          paymentId,
          bookingId,
          transactionId: payment.transactionId,
        }),
      }),
      `caterpro-${payment.transactionId}`,
    );
    expect(mocks.saveStripeCheckoutSession).toHaveBeenCalledWith(
      paymentId,
      checkoutSession,
    );
  });

  it("does not create a checkout session for an incomplete booking", async () => {
    mocks.findCustomerBookingForPayment.mockResolvedValue({
      ...booking,
      bookingStatus: "In Progress",
    });

    await expect(
      createCustomerStripeCheckout(customerId, bookingId),
    ).rejects.toMatchObject({ code: "PAYMENT_NOT_ELIGIBLE" });
    expect(mocks.reserveStripePayment).not.toHaveBeenCalled();
    expect(mocks.createStripeCheckoutSession).not.toHaveBeenCalled();
  });

  it("does not create a checkout session for another customer's booking", async () => {
    mocks.findCustomerBookingForPayment.mockResolvedValue(null);

    await expect(
      createCustomerStripeCheckout(customerId, bookingId),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });
    expect(mocks.reserveStripePayment).not.toHaveBeenCalled();
    expect(mocks.createStripeCheckoutSession).not.toHaveBeenCalled();
  });

  it("does not accept an already paid booking", async () => {
    mocks.findCustomerBookingForPayment.mockResolvedValue({
      ...booking,
      paymentStatus: "Paid",
    });

    await expect(
      createCustomerStripeCheckout(customerId, bookingId),
    ).rejects.toMatchObject({ code: "PAYMENT_ALREADY_PAID" });
    expect(mocks.createStripeCheckoutSession).not.toHaveBeenCalled();
  });

  it("settles only after retrieving a paid Stripe session server-side", async () => {
    const paidSession = {
      ...checkoutSession,
      status: "complete",
      payment_status: "paid",
    };
    mocks.retrieveStripeCheckoutSession.mockResolvedValue(paidSession);

    const result = await verifyCustomerStripeCheckout(customerId, sessionId);

    expect(mocks.retrieveStripeCheckoutSession).toHaveBeenCalledWith(sessionId);
    expect(mocks.settleStripePayment).toHaveBeenCalledWith(
      paymentId,
      paidSession,
      { verificationSource: "stripe-session-retrieval" },
    );
    expect(result).toEqual({ paymentStatus: "Paid", verified: true });
  });

  it("does not settle a session Stripe has not marked Paid", async () => {
    mocks.retrieveStripeCheckoutSession.mockResolvedValue({
      ...checkoutSession,
      status: "complete",
    });
    const result = await verifyCustomerStripeCheckout(customerId, sessionId);

    expect(result.paymentStatus).toBe("PendingVerification");
    expect(mocks.settleStripePayment).not.toHaveBeenCalled();
  });

  it("does not settle a completed Checkout event while Stripe says unpaid", async () => {
    mocks.findStripePaymentById.mockResolvedValue(payment);
    const unpaidSession = {
      ...checkoutSession,
      status: "complete",
    };

    await processStripeWebhookEvent({
      id: "evt_unpaid",
      type: "checkout.session.completed",
      data: { object: unpaidSession },
    });

    expect(mocks.setStripePaymentStatus).toHaveBeenCalledWith(
      paymentId,
      unpaidSession,
      "PendingVerification",
      "evt_unpaid",
    );
    expect(mocks.settleStripePayment).not.toHaveBeenCalled();
  });

  it("does not reveal a Stripe session belonging to another customer", async () => {
    mocks.findCustomerStripePaymentBySession.mockResolvedValue(null);

    await expect(
      verifyCustomerStripeCheckout(customerId, sessionId),
    ).rejects.toMatchObject({ code: "PAYMENT_NOT_FOUND" });
    expect(mocks.retrieveStripeCheckoutSession).not.toHaveBeenCalled();
  });

  it("ignores unsupported Stripe events", async () => {
    await expect(
      processStripeWebhookEvent({
        id: "evt_123",
        type: "payment_intent.created",
        data: { object: {} },
      }),
    ).resolves.toEqual({ processed: false });
    expect(mocks.findStripePaymentById).not.toHaveBeenCalled();
  });

  it("settles a valid paid Checkout webhook idempotently through the repository", async () => {
    mocks.findStripePaymentById.mockResolvedValue(payment);
    const paidSession = {
      ...checkoutSession,
      status: "complete",
      payment_status: "paid",
    };

    await processStripeWebhookEvent({
      id: "evt_123",
      type: "checkout.session.completed",
      data: { object: paidSession },
    });

    expect(mocks.settleStripePayment).toHaveBeenCalledWith(
      paymentId,
      paidSession,
      { eventId: "evt_123", verificationSource: "stripe-webhook" },
    );
  });

  it("rejects a fabricated payment reference in a signed Stripe event", async () => {
    mocks.findStripePaymentById.mockResolvedValue(payment);
    await expect(
      processStripeWebhookEvent({
        id: "evt_123",
        type: "checkout.session.completed",
        data: {
          object: {
            ...checkoutSession,
            metadata: {
            ...checkoutSession.metadata,
            paymentId: "66f000000000000000000999",
            },
          },
        },
      }),
    ).rejects.toMatchObject({ code: "PAYMENT_VERIFICATION_FAILED" });
    expect(mocks.settleStripePayment).not.toHaveBeenCalled();
  });
});
