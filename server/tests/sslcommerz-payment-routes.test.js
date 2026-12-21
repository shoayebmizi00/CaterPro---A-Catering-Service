import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: {
    id: "66f000000000000000000002",
    role: "customer",
  },
  createSession: vi.fn(),
  verifyPayment: vi.fn(),
  processCallback: vi.fn(),
  processFailure: vi.fn(),
  processSuccess: vi.fn(),
}));

vi.mock("../src/middlewares/authentication.js", () => ({
  requireAuth: (request, response, next) => {
    request.authenticatedUser = state.user;
    next();
  },
}));

vi.mock("../src/modules/payments/sslcommerz-payments.service.js", () => ({
  createCustomerSslCommerzPaymentSession: state.createSession,
  verifyCustomerSslCommerzPayment: state.verifyPayment,
  processSslCommerzCallback: state.processCallback,
  processSslCommerzFailureCallback: state.processFailure,
  processSslCommerzSuccessCallback: state.processSuccess,
}));

const { customerPaymentsRouter } = await import(
  "../src/modules/payments/payments.routes.js"
);
const { bookingsRouter } = await import(
  "../src/modules/bookings/bookings.routes.js"
);
const { errorHandler } = await import("../src/middlewares/error-handler.js");

const api = express();
api.use(express.json());
api.use(express.urlencoded({ extended: false }));
api.use("/api/v1/bookings", bookingsRouter);
api.use("/api/v1/payments", customerPaymentsRouter);
api.use(errorHandler);

const BOOKING_ID = "66f000000000000000000042";
const PAYMENT_ID = "66f000000000000000000501";
const TRANSACTION_ID = "cp_sslcommercetest01";

describe("SSLCommerz payment routes", () => {
  beforeEach(() => {
    state.user.role = "customer";
    state.createSession.mockReset();
    state.verifyPayment.mockReset();
    state.processCallback.mockReset();
    state.processFailure.mockReset();
    state.processSuccess.mockReset();
    state.createSession.mockResolvedValue({
      paymentId: PAYMENT_ID,
      transactionId: TRANSACTION_ID,
      provider: "SSLCommerz",
      amount: "60000.00",
      currency: "BDT",
      redirectUrl: `https://sandbox.sslcommerz.com/EasyCheckOut/${TRANSACTION_ID}`,
      expiresAt: null,
    });
    state.verifyPayment.mockResolvedValue({
      paymentStatus: "Paid",
      verified: true,
    });
    state.processSuccess.mockResolvedValue({
      paymentId: PAYMENT_ID,
      bookingId: BOOKING_ID,
      transactionId: TRANSACTION_ID,
      paymentStatus: "Paid",
      verified: true,
    });
    state.processFailure.mockResolvedValue({
      paymentId: PAYMENT_ID,
      bookingId: BOOKING_ID,
      transactionId: TRANSACTION_ID,
      paymentStatus: "Failed",
      verified: false,
    });
    state.processCallback.mockResolvedValue({
      paymentId: PAYMENT_ID,
      bookingId: BOOKING_ID,
      transactionId: TRANSACTION_ID,
      paymentStatus: "Paid",
      verified: true,
    });
  });

  it("creates an SSLCommerz session for the authenticated customer's booking", async () => {
    const response = await request(api)
      .post(`/api/v1/bookings/${BOOKING_ID}/payment-session`)
      .send({ provider: "sslcommerz" })
      .expect(201);

    expect(state.createSession).toHaveBeenCalledWith(
      state.user,
      BOOKING_ID,
    );
    expect(response.body.data.redirectUrl).toContain("sandbox.sslcommerz.com");
  });

  it("rejects amounts and unknown providers on session creation", async () => {
    await request(api)
      .post(`/api/v1/bookings/${BOOKING_ID}/payment-session`)
      .send({ provider: "sslcommerz", amount: 1 })
      .expect(400);
    await request(api)
      .post(`/api/v1/bookings/${BOOKING_ID}/payment-session`)
      .send({ provider: "stripe" })
      .expect(400);

    expect(state.createSession).not.toHaveBeenCalled();
  });

  it("prevents managers from starting customer payment sessions", async () => {
    state.user.role = "manager";

    await request(api)
      .post(`/api/v1/bookings/${BOOKING_ID}/payment-session`)
      .send({ provider: "sslcommerz" })
      .expect(403);

    expect(state.createSession).not.toHaveBeenCalled();
  });

  it("redirects the browser to the booking after a verified success callback", async () => {
    const response = await request(api)
      .post("/api/v1/payments/sslcommerz/success")
      .type("form")
      .send({
        tran_id: TRANSACTION_ID,
        val_id: "validated-reference",
        status: "VALID",
        amount: "60000.00",
        currency: "BDT",
      })
      .expect(303);

    expect(state.processSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        tran_id: TRANSACTION_ID,
        val_id: "validated-reference",
      }),
    );
    expect(response.headers.location).toBe(
      `http://localhost:3000/dashboard/customer/bookings/${BOOKING_ID}?payment=success&tran_id=${TRANSACTION_ID}`,
    );
  });

  it("never reports success when callback verification fails", async () => {
    state.processSuccess.mockRejectedValue(
      new Error("Verification failed."),
    );

    const response = await request(api)
      .post("/api/v1/payments/sslcommerz/success")
      .type("form")
      .send({
        tran_id: TRANSACTION_ID,
        val_id: "forged-reference",
        status: "VALID",
        amount: "60000.00",
        currency: "BDT",
      })
      .expect(303);

    expect(response.headers.location).toBe(
      `http://localhost:3000/dashboard/customer/bookings?payment=pending&tran_id=${TRANSACTION_ID}`,
    );
  });

  it("records failed and cancelled callbacks and redirects without marking paid", async () => {
    const failed = await request(api)
      .post("/api/v1/payments/sslcommerz/fail")
      .type("form")
      .send({ tran_id: TRANSACTION_ID, status: "FAILED" })
      .expect(303);
    expect(state.processFailure).toHaveBeenCalledWith(
      expect.objectContaining({ tran_id: TRANSACTION_ID }),
      expect.objectContaining({ targetStatus: "Failed" }),
    );
    expect(failed.headers.location).toBe(
      `http://localhost:3000/dashboard/customer/bookings/${BOOKING_ID}?payment=failed&tran_id=${TRANSACTION_ID}`,
    );

    state.processFailure.mockResolvedValueOnce({
      paymentId: PAYMENT_ID,
      bookingId: BOOKING_ID,
      transactionId: TRANSACTION_ID,
      paymentStatus: "Cancelled",
      verified: false,
    });
    const cancelled = await request(api)
      .post("/api/v1/payments/sslcommerz/cancel")
      .type("form")
      .send({ tran_id: TRANSACTION_ID, status: "CANCELLED" })
      .expect(303);
    expect(cancelled.headers.location).toBe(
      `http://localhost:3000/dashboard/customer/bookings/${BOOKING_ID}?payment=cancelled&tran_id=${TRANSACTION_ID}`,
    );
  });

  it("acknowledges an IPN with the JSON envelope after processing", async () => {
    const response = await request(api)
      .post("/api/v1/payments/sslcommerz/ipn")
      .type("form")
      .send({
        tran_id: TRANSACTION_ID,
        val_id: "validated-reference",
        status: "VALID",
        amount: "60000.00",
        currency: "BDT",
      })
      .expect(200);

    expect(state.processCallback).toHaveBeenCalledWith(
      expect.objectContaining({ tran_id: TRANSACTION_ID }),
      { source: "sslcommerz-ipn" },
    );
    expect(response.body.data).toEqual({ accepted: true });
  });

  it("surfaces callback validation failures as JSON errors", async () => {
    const { AppError } = await import("../src/utils/app-error.js");
    state.processCallback.mockRejectedValueOnce(
      new AppError(
        400,
        "INVALID_GATEWAY_CALLBACK",
        "The SSLCommerz callback is invalid.",
      ),
    );

    const response = await request(api)
      .post("/api/v1/payments/sslcommerz/callback")
      .send({ status: "VALID", val_id: "replay-val-id", amount: "1.00" })
      .expect(400);

    expect(response.body.errors[0].code).toBe("INVALID_GATEWAY_CALLBACK");
    expect(state.processCallback).toHaveBeenCalled();
  });

  it("verifies a customer transaction reference over the authenticated endpoint", async () => {
    await request(api)
      .post("/api/v1/payments/sslcommerz/verify")
      .send({ tranId: TRANSACTION_ID })
      .expect(200);

    expect(state.verifyPayment).toHaveBeenCalledWith(
      state.user.id,
      TRANSACTION_ID,
    );

    await request(api)
      .post("/api/v1/payments/sslcommerz/verify")
      .send({ tranId: TRANSACTION_ID, paymentStatus: "Paid" })
      .expect(400);
    expect(state.verifyPayment).toHaveBeenCalledTimes(1);
  });
});
