import { Decimal128, ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collections: {},
  createPaymentOutcomeNotifications: vi.fn(),
  getCollection: vi.fn((name) => mocks.collections[name]),
  withMongoTransaction: vi.fn((operation) => operation({ transaction: true })),
}));

vi.mock("../src/database/connection.js", () => ({
  getCollection: mocks.getCollection,
}));
vi.mock("../src/database/indexes.js", () => ({
  registerCollectionIndexes: vi.fn(),
}));
vi.mock("../src/database/transactions.js", () => ({
  withMongoTransaction: mocks.withMongoTransaction,
}));
vi.mock("../src/modules/payments/payment-notifications.js", () => ({
  createPaymentOutcomeNotifications: mocks.createPaymentOutcomeNotifications,
}));

const { setStripePaymentStatus, settleStripePayment } =
  await import("../src/modules/payments/payments.repository.js");

const paymentId = new ObjectId("66f000000000000000000501");
const bookingId = new ObjectId("66f000000000000000000042");
const payment = {
  _id: paymentId,
  transactionId: "transaction-123",
  bookingId,
  customerId: "66f000000000000000000002",
  managerId: "66f000000000000000000003",
  amount: Decimal128.fromString("60000.00"),
  currency: "BDT",
  provider: "Stripe",
  paymentStatus: "Initiated",
  verification: { verified: false },
};
const booking = {
  _id: bookingId,
  customerId: payment.customerId,
  managerId: payment.managerId,
  bookingStatus: "Completed",
  paymentStatus: "Unpaid",
  totalAmount: Decimal128.fromString("60000.00"),
  currency: "BDT",
  packageSnapshot: { name: "Royal Feast" },
};
const checkoutSession = {
  object: "checkout.session",
  mode: "payment",
  livemode: false,
  id: "cs_test_caterpro123",
  status: "complete",
  payment_status: "paid",
  amount_total: 6_000_000,
  currency: "bdt",
  payment_intent: "pi_test_caterpro",
  metadata: {
    paymentId: String(paymentId),
    bookingId: String(bookingId),
    transactionId: payment.transactionId,
  },
};

describe("Stripe payment settlement", () => {
  beforeEach(() => {
    payment.paymentStatus = "Initiated";
    payment.verification = { verified: false };
    booking.bookingStatus = "Completed";
    booking.paymentStatus = "Unpaid";
    mocks.getCollection.mockClear();
    mocks.createPaymentOutcomeNotifications.mockReset();
    mocks.createPaymentOutcomeNotifications.mockResolvedValue([]);
    mocks.withMongoTransaction.mockClear();
    mocks.collections.payments = {
      findOne: vi.fn().mockResolvedValue(payment),
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    };
    mocks.collections.bookings = {
      findOne: vi.fn().mockResolvedValue(booking),
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    };
  });

  it("atomically marks the verified payment and completed booking Paid", async () => {
    const result = await settleStripePayment(
      String(paymentId),
      checkoutSession,
      { eventId: "evt_test_123" },
    );

    expect(result).toEqual({ paymentStatus: "Paid", verified: true });
    expect(mocks.collections.payments.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: paymentId,
        paymentStatus: { $in: ["Initiated", "PendingVerification"] },
      }),
      expect.objectContaining({
        $set: expect.objectContaining({
          paymentStatus: "Paid",
          gatewayTransactionReference: "pi_test_caterpro",
          stripeEventId: "evt_test_123",
          verification: expect.objectContaining({ verified: true }),
        }),
      }),
      expect.objectContaining({ session: { transaction: true } }),
    );
    expect(mocks.collections.bookings.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: bookingId,
        bookingStatus: "Completed",
        paymentStatus: "Unpaid",
      }),
      { $set: expect.objectContaining({ paymentStatus: "Paid" }) },
      expect.objectContaining({ session: { transaction: true } }),
    );
    expect(mocks.createPaymentOutcomeNotifications).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: String(paymentId),
        paymentStatus: "Paid",
        amount: "60000.00",
      }),
      { transaction: true },
    );
  });

  it("rejects a Stripe amount that differs from the stored booking total", async () => {
    await expect(
      settleStripePayment(String(paymentId), {
        ...checkoutSession,
        amount_total: 6_000_001,
      }),
    ).rejects.toMatchObject({ code: "PAYMENT_AMOUNT_MISMATCH" });

    expect(mocks.collections.payments.updateOne).not.toHaveBeenCalled();
    expect(mocks.collections.bookings.updateOne).not.toHaveBeenCalled();
  });

  it("refuses settlement when the booking is no longer Completed and Unpaid", async () => {
    booking.bookingStatus = "In Progress";

    await expect(
      settleStripePayment(String(paymentId), checkoutSession),
    ).rejects.toMatchObject({ code: "PAYMENT_NOT_ELIGIBLE" });

    expect(mocks.collections.payments.updateOne).not.toHaveBeenCalled();
    expect(mocks.collections.bookings.updateOne).not.toHaveBeenCalled();
  });

  it("does not repeat updates or notifications for an already settled payment", async () => {
    payment.paymentStatus = "Paid";
    payment.verification = { verified: true };

    const result = await settleStripePayment(
      String(paymentId),
      checkoutSession,
      { eventId: "evt_replay" },
    );

    expect(result).toEqual({ paymentStatus: "Paid", verified: true });
    expect(mocks.collections.payments.updateOne).not.toHaveBeenCalled();
    expect(mocks.collections.bookings.updateOne).not.toHaveBeenCalled();
    expect(mocks.createPaymentOutcomeNotifications).not.toHaveBeenCalled();
  });

  it("notifies payment failure recipients in the same transaction", async () => {
    const failedSession = {
      ...checkoutSession,
      payment_status: "unpaid",
    };

    await setStripePaymentStatus(
      String(paymentId),
      failedSession,
      "Failed",
      "evt_test_failed",
    );

    expect(mocks.collections.payments.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: paymentId,
        paymentStatus: { $in: ["Initiated", "PendingVerification"] },
      }),
      expect.objectContaining({
        $set: expect.objectContaining({
          paymentStatus: "Failed",
          stripeEventId: "evt_test_failed",
        }),
      }),
      expect.objectContaining({ session: { transaction: true } }),
    );
    expect(mocks.createPaymentOutcomeNotifications).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: String(paymentId),
        paymentStatus: "Failed",
        amount: "60000.00",
      }),
      { transaction: true },
    );
  });
});
