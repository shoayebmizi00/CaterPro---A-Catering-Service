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

const {
  reserveSslCommerzPayment,
  setSslCommerzPaymentStatus,
  settleSslCommerzPayment,
} = await import("../src/modules/payments/payments.repository.js");

const paymentId = new ObjectId("66f000000000000000000501");
const bookingId = new ObjectId("66f000000000000000000042");
const payment = {
  _id: paymentId,
  transactionId: "cp_sslcommercetest01",
  bookingId,
  customerId: "66f000000000000000000002",
  managerId: "66f000000000000000000003",
  amount: Decimal128.fromString("60000.00"),
  currency: "BDT",
  provider: "SSLCommerz",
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
const validation = {
  status: "VALID",
  tran_id: payment.transactionId,
  val_id: "validated-reference-123",
  bank_tran_id: "BANK123456",
  amount: "60000.00",
  currency: "BDT",
  card_type: "VISA-Dutch Bangla",
};

describe("SSLCommerz payment persistence", () => {
  beforeEach(() => {
    payment.paymentStatus = "Initiated";
    payment.verification = { verified: false };
    booking.bookingStatus = "Completed";
    booking.paymentStatus = "Unpaid";
    validation.status = "VALID";
    validation.amount = "60000.00";
    validation.currency = "BDT";
    validation.tran_id = payment.transactionId;
    mocks.getCollection.mockClear();
    mocks.createPaymentOutcomeNotifications.mockReset();
    mocks.createPaymentOutcomeNotifications.mockResolvedValue([]);
    mocks.withMongoTransaction.mockClear();
    mocks.collections.payments = {
      findOne: vi.fn().mockResolvedValue(payment),
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
      insertOne: vi.fn().mockResolvedValue({ acknowledged: true }),
    };
    mocks.collections.bookings = {
      findOne: vi.fn().mockResolvedValue(booking),
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 }),
    };
  });

  it("atomically marks the validated payment and completed booking Paid", async () => {
    const result = await settleSslCommerzPayment(String(paymentId), validation, {
      source: "sslcommerz-ipn",
    });

    expect(result).toEqual({ paymentStatus: "Paid", verified: true });
    expect(mocks.collections.payments.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: paymentId,
        provider: "SSLCommerz",
        paymentStatus: { $in: ["Initiated", "PendingVerification"] },
      }),
      expect.objectContaining({
        $set: expect.objectContaining({
          paymentStatus: "Paid",
          gatewayValId: "validated-reference-123",
          gatewayBankTranId: "BANK123456",
          verification: expect.objectContaining({
            verified: true,
            source: "sslcommerz-ipn",
            amountMatched: true,
            currencyMatched: true,
          }),
        }),
      }),
      expect.objectContaining({ session: { transaction: true } }),
    );
    expect(mocks.collections.bookings.updateOne).toHaveBeenCalledWith(
      {
        _id: bookingId,
        bookingStatus: "Completed",
        paymentStatus: "Unpaid",
      },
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

  it("rejects an amount that differs from the stored booking total", async () => {
    await expect(
      settleSslCommerzPayment(String(paymentId), {
        ...validation,
        amount: "60000.01",
      }),
    ).rejects.toMatchObject({ code: "PAYMENT_AMOUNT_MISMATCH" });

    expect(mocks.collections.payments.updateOne).not.toHaveBeenCalled();
    expect(mocks.collections.bookings.updateOne).not.toHaveBeenCalled();
  });

  it("rejects a currency that differs from the stored booking currency", async () => {
    await expect(
      settleSslCommerzPayment(String(paymentId), {
        ...validation,
        currency: "USD",
      }),
    ).rejects.toMatchObject({ code: "PAYMENT_CURRENCY_MISMATCH" });

    expect(mocks.collections.payments.updateOne).not.toHaveBeenCalled();
  });

  it("rejects a validation response that is not VALID", async () => {
    await expect(
      settleSslCommerzPayment(String(paymentId), {
        ...validation,
        status: "INVALID_TRANSACTION",
      }),
    ).rejects.toMatchObject({ code: "PAYMENT_VERIFICATION_FAILED" });

    expect(mocks.collections.payments.updateOne).not.toHaveBeenCalled();
  });

  it("is idempotent once the payment is already Paid", async () => {
    payment.paymentStatus = "Paid";
    payment.verification = { verified: true };

    const result = await settleSslCommerzPayment(String(paymentId), validation);

    expect(result).toEqual({ paymentStatus: "Paid", verified: true });
    expect(mocks.collections.payments.updateOne).not.toHaveBeenCalled();
    expect(mocks.collections.bookings.updateOne).not.toHaveBeenCalled();
    expect(mocks.createPaymentOutcomeNotifications).not.toHaveBeenCalled();
  });

  it("records Failed status without changing the booking from Unpaid", async () => {
    const result = await setSslCommerzPaymentStatus(
      String(paymentId),
      "Failed",
      {
        metadata: { status: "FAILED", bankTranId: "BANK-FAIL" },
        source: "sslcommerz-fail-callback",
      },
    );

    expect(result).toEqual({ paymentStatus: "Failed", verified: false });
    expect(mocks.collections.payments.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: paymentId,
        paymentStatus: { $in: ["Initiated", "PendingVerification"] },
      }),
      expect.objectContaining({
        $set: expect.objectContaining({
          paymentStatus: "Failed",
          verification: expect.objectContaining({ verified: false }),
        }),
      }),
      expect.objectContaining({ session: { transaction: true } }),
    );
    expect(mocks.collections.bookings.updateOne).not.toHaveBeenCalled();
    expect(mocks.createPaymentOutcomeNotifications).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentId: String(paymentId),
        paymentStatus: "Failed",
      }),
      { transaction: true },
    );
  });

  it("reuses an active payment session and prevents concurrent duplicates", async () => {
    const existing = { ...payment };
    mocks.collections.payments.findOne.mockResolvedValueOnce(existing);

    const reserved = await reserveSslCommerzPayment(booking, payment.customerId);

    expect(reserved).toBe(existing);
    expect(mocks.collections.payments.insertOne).not.toHaveBeenCalled();
  });

  it("reserves a new Initiated SSLCommerz payment for a Completed Unpaid booking", async () => {
    mocks.collections.payments.findOne.mockResolvedValueOnce(null);

    const reserved = await reserveSslCommerzPayment(booking, payment.customerId);

    expect(reserved.provider).toBe("SSLCommerz");
    expect(reserved.paymentStatus).toBe("Initiated");
    expect(reserved.transactionId).toMatch(/^cp_[a-f0-9]{20}$/);
    expect(reserved.amount.toString()).toBe("60000.00");
    expect(mocks.collections.payments.insertOne).toHaveBeenCalledWith(reserved);
  });
});
