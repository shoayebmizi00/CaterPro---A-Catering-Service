import { Decimal128, ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findBookingByIdForPayment: vi.fn(),
  findCustomerBookingForPayment: vi.fn(),
  findCustomerSslCommerzPaymentByTransactionId: vi.fn(),
  findSslCommerzPaymentByTransactionId: vi.fn(),
  recordSslCommerzCallbackMetadata: vi.fn(),
  reserveSslCommerzPayment: vi.fn(),
  saveSslCommerzSession: vi.fn(),
  setSslCommerzPaymentStatus: vi.fn(),
  settleSslCommerzPayment: vi.fn(),
  assertSslCommerzConfigured: vi.fn(),
  initializeSslCommerzPayment: vi.fn(),
  querySslCommerzTransaction: vi.fn(),
  validateSslCommerzPayment: vi.fn(),
}));

vi.mock("../src/modules/payments/payments.repository.js", () => ({
  findBookingByIdForPayment: mocks.findBookingByIdForPayment,
  findCustomerBookingForPayment: mocks.findCustomerBookingForPayment,
  findCustomerSslCommerzPaymentByTransactionId:
    mocks.findCustomerSslCommerzPaymentByTransactionId,
  findSslCommerzPaymentByTransactionId:
    mocks.findSslCommerzPaymentByTransactionId,
  recordSslCommerzCallbackMetadata: mocks.recordSslCommerzCallbackMetadata,
  reserveSslCommerzPayment: mocks.reserveSslCommerzPayment,
  saveSslCommerzSession: mocks.saveSslCommerzSession,
  setSslCommerzPaymentStatus: mocks.setSslCommerzPaymentStatus,
  settleSslCommerzPayment: mocks.settleSslCommerzPayment,
}));

vi.mock("../src/modules/payments/sslcommerz-provider.js", () => ({
  assertSslCommerzConfigured: mocks.assertSslCommerzConfigured,
  initializeSslCommerzPayment: mocks.initializeSslCommerzPayment,
  querySslCommerzTransaction: mocks.querySslCommerzTransaction,
  validateSslCommerzPayment: mocks.validateSslCommerzPayment,
}));

const {
  createCustomerSslCommerzPaymentSession,
  processSslCommerzCallback,
  processSslCommerzFailureCallback,
  processSslCommerzSuccessCallback,
  verifyCustomerSslCommerzPayment,
} = await import("../src/modules/payments/sslcommerz-payments.service.js");

const bookingId = new ObjectId("66f000000000000000000042");
const paymentId = new ObjectId("66f000000000000000000501");
const customer = {
  id: "66f000000000000000000002",
  name: "Aisha Rahman",
  email: "aisha@example.test",
  phone: "+8801712345678",
};
const booking = {
  _id: bookingId,
  customerId: customer.id,
  managerId: "66f000000000000000000003",
  bookingStatus: "Completed",
  paymentStatus: "Unpaid",
  totalAmount: Decimal128.fromString("60000.00"),
  currency: "BDT",
  guestCount: 120,
  eventLocation: {
    venueName: "Lakeshore Convention Hall",
    addressLine: "House 12, Road 5",
    city: "Dhaka",
    postalCode: "1212",
    country: "Bangladesh",
  },
  packageSnapshot: { name: "Royal Feast", categoryName: "Wedding" },
};
const payment = {
  _id: paymentId,
  transactionId: "cp_sslcommercetest01",
  bookingId,
  customerId: customer.id,
  managerId: booking.managerId,
  amount: Decimal128.fromString("60000.00"),
  currency: "BDT",
  provider: "SSLCommerz",
  paymentStatus: "Initiated",
  verification: { verified: false },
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

describe("SSLCommerz payment service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    payment.paymentStatus = "Initiated";
    payment.verification = { verified: false };
    payment.gatewayValId = undefined;
    booking.bookingStatus = "Completed";
    booking.paymentStatus = "Unpaid";

    mocks.findCustomerBookingForPayment.mockResolvedValue(booking);
    mocks.reserveSslCommerzPayment.mockResolvedValue({ ...payment });
    mocks.initializeSslCommerzPayment.mockResolvedValue({
      gatewayPageURL:
        "https://sandbox.sslcommerz.com/EasyCheckOut/test-cp_sslcommercetest01",
      sessionKey: "SESSIONKEY123",
    });
    mocks.saveSslCommerzSession.mockResolvedValue();
    mocks.findSslCommerzPaymentByTransactionId.mockResolvedValue({ ...payment });
    mocks.findBookingByIdForPayment.mockResolvedValue(booking);
    mocks.recordSslCommerzCallbackMetadata.mockResolvedValue();
    mocks.validateSslCommerzPayment.mockResolvedValue(validation);
    mocks.settleSslCommerzPayment.mockResolvedValue({
      paymentStatus: "Paid",
      verified: true,
    });
    mocks.querySslCommerzTransaction.mockResolvedValue(null);
    mocks.setSslCommerzPaymentStatus.mockResolvedValue({
      paymentStatus: "Failed",
      verified: false,
    });
  });

  describe("session creation", () => {
    it("initializes a full-amount BDT session with server-generated references and callback URLs", async () => {
      const result = await createCustomerSslCommerzPaymentSession(
        customer,
        String(bookingId),
      );

      expect(mocks.assertSslCommerzConfigured).toHaveBeenCalled();
      expect(mocks.findCustomerBookingForPayment).toHaveBeenCalledWith(
        customer.id,
        String(bookingId),
      );
      expect(mocks.reserveSslCommerzPayment).toHaveBeenCalledWith(
        booking,
        customer.id,
      );
      expect(mocks.initializeSslCommerzPayment).toHaveBeenCalledWith(
        expect.objectContaining({
          total_amount: "60000.00",
          currency: "BDT",
          tran_id: payment.transactionId,
          success_url:
            "http://localhost:5000/api/v1/payments/sslcommerz/success",
          fail_url: "http://localhost:5000/api/v1/payments/sslcommerz/fail",
          cancel_url:
            "http://localhost:5000/api/v1/payments/sslcommerz/cancel",
          ipn_url: "http://localhost:5000/api/v1/payments/sslcommerz/ipn",
          shipping_method: "Courier",
          product_profile: "general",
          product_category: "Wedding",
          productcategory: "Wedding",
          cus_name: "Aisha Rahman",
          cus_email: "aisha@example.test",
          cus_phone: "01712345678",
          cus_city: "Dhaka",
          cus_country: "Bangladesh",
          value_a: String(bookingId),
          value_b: String(paymentId),
        }),
      );
      expect(mocks.saveSslCommerzSession).toHaveBeenCalledWith(
        String(paymentId),
        {
          sessionKey: "SESSIONKEY123",
          redirectUrl:
            "https://sandbox.sslcommerz.com/EasyCheckOut/test-cp_sslcommercetest01",
        },
      );
      expect(result).toEqual({
        paymentId: String(paymentId),
        transactionId: payment.transactionId,
        provider: "SSLCommerz",
        amount: "60000.00",
        currency: "BDT",
        redirectUrl:
          "https://sandbox.sslcommerz.com/EasyCheckOut/test-cp_sslcommercetest01",
        expiresAt: null,
      });
    });

    it("sanitizes non-ASCII customer and location fields for the gateway", async () => {
      mocks.findCustomerBookingForPayment.mockResolvedValueOnce({
        ...booking,
        eventLocation: {
          venueName: "লেকশোর কনভেনশন হল",
          addressLine: "বাড়ি ১২, রোড ৫, ধানমন্ডি",
          city: "ঢাকা",
          postalCode: "১২০৯",
          country: "বাংলাদেশ",
        },
      });

      await createCustomerSslCommerzPaymentSession(
        { ...customer, name: "আয়েশা রহমান" },
        String(bookingId),
      );

      expect(mocks.initializeSslCommerzPayment).toHaveBeenCalledWith(
        expect.objectContaining({
          cus_name: "Customer",
          cus_add1: "Dhaka",
          cus_add2: "Dhaka",
          cus_city: "Dhaka",
          cus_state: "Dhaka",
          cus_postcode: "1000",
          cus_country: "Bangladesh",
          ship_name: "Customer",
          ship_add1: "Dhaka",
          ship_city: "Dhaka",
          ship_country: "Bangladesh",
        }),
      );
    });

    it("rejects bookings that are not Completed and Unpaid", async () => {
      mocks.findCustomerBookingForPayment.mockResolvedValueOnce({
        ...booking,
        bookingStatus: "Confirmed",
      });
      await expect(
        createCustomerSslCommerzPaymentSession(customer, String(bookingId)),
      ).rejects.toMatchObject({ code: "PAYMENT_NOT_ELIGIBLE" });

      mocks.findCustomerBookingForPayment.mockResolvedValueOnce({
        ...booking,
        paymentStatus: "Paid",
      });
      await expect(
        createCustomerSslCommerzPaymentSession(customer, String(bookingId)),
      ).rejects.toMatchObject({ code: "PAYMENT_ALREADY_PAID" });

      expect(mocks.reserveSslCommerzPayment).not.toHaveBeenCalled();
    });

    it("returns not found for another customer's booking", async () => {
      mocks.findCustomerBookingForPayment.mockResolvedValueOnce(null);

      await expect(
        createCustomerSslCommerzPaymentSession(customer, String(bookingId)),
      ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });
    });

    it("rejects non-BDT bookings and mismatched active payment records", async () => {
      mocks.findCustomerBookingForPayment.mockResolvedValueOnce({
        ...booking,
        currency: "USD",
      });
      await expect(
        createCustomerSslCommerzPaymentSession(customer, String(bookingId)),
      ).rejects.toMatchObject({ code: "PAYMENT_CURRENCY_MISMATCH" });

      mocks.reserveSslCommerzPayment.mockResolvedValueOnce({
        ...payment,
        provider: "Stripe",
      });
      await expect(
        createCustomerSslCommerzPaymentSession(customer, String(bookingId)),
      ).rejects.toMatchObject({ code: "DUPLICATE_PAYMENT_SESSION" });
    });
  });

  describe("success and callback verification", () => {
    it("validates the callback with SSLCommerz before settling Paid", async () => {
      const result = await processSslCommerzSuccessCallback({
        tran_id: payment.transactionId,
        val_id: "validated-reference-123",
        status: "VALID",
        amount: "60000.00",
        currency: "BDT",
        bank_tran_id: "BANK123456",
        card_type: "VISA-Dutch Bangla",
      });

      expect(mocks.validateSslCommerzPayment).toHaveBeenCalledWith(
        "validated-reference-123",
      );
      expect(mocks.recordSslCommerzCallbackMetadata).toHaveBeenCalledWith(
        String(paymentId),
        expect.objectContaining({
          valId: "validated-reference-123",
          bankTranId: "BANK123456",
          status: "VALID",
        }),
      );
      expect(mocks.settleSslCommerzPayment).toHaveBeenCalledWith(
        String(paymentId),
        validation,
        { source: "sslcommerz-success-callback" },
      );
      expect(result).toEqual({
        paymentId: String(paymentId),
        bookingId: String(bookingId),
        transactionId: payment.transactionId,
        paymentStatus: "Paid",
        verified: true,
      });
    });

    it("does not trust a success redirect when validation rejects the transaction", async () => {
      mocks.validateSslCommerzPayment.mockResolvedValueOnce({
        ...validation,
        status: "INVALID_TRANSACTION",
      });

      await expect(
        processSslCommerzSuccessCallback({
          tran_id: payment.transactionId,
          val_id: "forged-reference",
          status: "VALID",
          amount: "60000.00",
          currency: "BDT",
        }),
      ).rejects.toMatchObject({ code: "PAYMENT_VERIFICATION_FAILED" });

      expect(mocks.settleSslCommerzPayment).not.toHaveBeenCalled();
    });

    it("rejects a success callback whose amount or currency differs before validation", async () => {
      await expect(
        processSslCommerzSuccessCallback({
          tran_id: payment.transactionId,
          val_id: "validated-reference",
          amount: "1.00",
          currency: "BDT",
        }),
      ).rejects.toMatchObject({ code: "PAYMENT_AMOUNT_MISMATCH" });
      await expect(
        processSslCommerzSuccessCallback({
          tran_id: payment.transactionId,
          val_id: "validated-reference",
          amount: "60000.00",
          currency: "USD",
        }),
      ).rejects.toMatchObject({ code: "PAYMENT_CURRENCY_MISMATCH" });

      expect(mocks.validateSslCommerzPayment).not.toHaveBeenCalled();
    });

    it("rejects forged callbacks for unknown transaction references", async () => {
      mocks.findSslCommerzPaymentByTransactionId.mockResolvedValueOnce(null);

      await expect(
        processSslCommerzSuccessCallback({
          tran_id: "cp_unknownreference",
          val_id: "validated-reference",
          status: "VALID",
        }),
      ).rejects.toMatchObject({ code: "INVALID_GATEWAY_CALLBACK" });
    });

    it("settles an IPN whose validation response is VALIDATED", async () => {
      mocks.validateSslCommerzPayment.mockResolvedValueOnce({
        ...validation,
        status: "VALIDATED",
      });

      const result = await processSslCommerzCallback(
        {
          tran_id: payment.transactionId,
          val_id: "validated-reference-123",
          status: "VALID",
          amount: "60000.00",
          currency: "BDT",
        },
        { source: "sslcommerz-ipn" },
      );

      expect(mocks.settleSslCommerzPayment).toHaveBeenCalledWith(
        String(paymentId),
        expect.objectContaining({ status: "VALIDATED" }),
        { source: "sslcommerz-ipn" },
      );
      expect(result.paymentStatus).toBe("Paid");
    });
  });

  describe("failed, cancelled, and verification flows", () => {
    it("records failure callbacks as Failed without marking the booking Paid", async () => {
      const result = await processSslCommerzFailureCallback(
        {
          tran_id: payment.transactionId,
          status: "FAILED",
          amount: "60000.00",
          currency: "BDT",
          bank_tran_id: "BANK-FAIL",
        },
        { targetStatus: "Failed", source: "sslcommerz-fail-callback" },
      );

      expect(mocks.setSslCommerzPaymentStatus).toHaveBeenCalledWith(
        String(paymentId),
        "Failed",
        expect.objectContaining({
          source: "sslcommerz-fail-callback",
          metadata: expect.objectContaining({ status: "FAILED" }),
        }),
      );
      expect(mocks.settleSslCommerzPayment).not.toHaveBeenCalled();
      expect(result.paymentStatus).toBe("Failed");
    });

    it("settles when a non-paid callback's gateway query shows a valid payment", async () => {
      mocks.querySslCommerzTransaction.mockResolvedValueOnce({
        tran_id: payment.transactionId,
        status: "VALID",
        val_id: "validated-reference-123",
        bank_tran_id: "BANK123456",
      });

      const result = await processSslCommerzFailureCallback({
        tran_id: payment.transactionId,
        status: "FAILED",
        amount: "60000.00",
        currency: "BDT",
      });

      expect(mocks.validateSslCommerzPayment).toHaveBeenCalledWith(
        "validated-reference-123",
      );
      expect(mocks.settleSslCommerzPayment).toHaveBeenCalledWith(
        String(paymentId),
        validation,
        { source: "sslcommerz-fail-callback" },
      );
      expect(mocks.setSslCommerzPaymentStatus).not.toHaveBeenCalled();
      expect(result.paymentStatus).toBe("Paid");
    });

    it("does not settle a forged failed callback that claims a valid status", async () => {
      await expect(
        processSslCommerzFailureCallback({
          tran_id: payment.transactionId,
          status: "VALID",
          amount: "60000.00",
          currency: "BDT",
        }),
      ).rejects.toMatchObject({ code: "PAYMENT_VERIFICATION_FAILED" });

      expect(mocks.setSslCommerzPaymentStatus).not.toHaveBeenCalled();
      expect(mocks.settleSslCommerzPayment).not.toHaveBeenCalled();
    });

    it("returns already Paid state during verification without calling the gateway", async () => {
      mocks.findCustomerSslCommerzPaymentByTransactionId.mockResolvedValueOnce({
        ...payment,
        paymentStatus: "Paid",
        verification: { verified: true },
      });

      const result = await verifyCustomerSslCommerzPayment(
        customer.id,
        payment.transactionId,
      );

      expect(result).toEqual({ paymentStatus: "Paid", verified: true });
      expect(mocks.validateSslCommerzPayment).not.toHaveBeenCalled();
      expect(mocks.querySslCommerzTransaction).not.toHaveBeenCalled();
    });

    it("verifies a pending payment using its stored val_id and settles when valid", async () => {
      mocks.findCustomerSslCommerzPaymentByTransactionId.mockResolvedValueOnce({
        ...payment,
        gatewayValId: "validated-reference-123",
      });

      const result = await verifyCustomerSslCommerzPayment(
        customer.id,
        payment.transactionId,
      );

      expect(mocks.validateSslCommerzPayment).toHaveBeenCalledWith(
        "validated-reference-123",
      );
      expect(mocks.settleSslCommerzPayment).toHaveBeenCalledWith(
        String(paymentId),
        validation,
        { source: "sslcommerz-verification" },
      );
      expect(result.paymentStatus).toBe("Paid");
    });

    it("falls back to the gateway transaction query when no val_id is stored", async () => {
      mocks.findCustomerSslCommerzPaymentByTransactionId.mockResolvedValueOnce(
        { ...payment },
      );
      mocks.querySslCommerzTransaction.mockResolvedValueOnce({
        tran_id: payment.transactionId,
        status: "VALID",
        val_id: "queried-reference-123",
        bank_tran_id: "BANK123456",
      });

      const result = await verifyCustomerSslCommerzPayment(
        customer.id,
        payment.transactionId,
      );

      expect(mocks.validateSslCommerzPayment).toHaveBeenCalledWith(
        "queried-reference-123",
      );
      expect(result.paymentStatus).toBe("Paid");
    });

    it("returns failed status without gateway calls and rejects unknown references", async () => {
      mocks.findCustomerSslCommerzPaymentByTransactionId.mockResolvedValueOnce({
        ...payment,
        paymentStatus: "Failed",
      });
      const failed = await verifyCustomerSslCommerzPayment(
        customer.id,
        payment.transactionId,
      );
      expect(failed).toEqual({ paymentStatus: "Failed", verified: false });
      expect(mocks.validateSslCommerzPayment).not.toHaveBeenCalled();

      mocks.findCustomerSslCommerzPaymentByTransactionId.mockResolvedValueOnce(
        null,
      );
      await expect(
        verifyCustomerSslCommerzPayment(customer.id, "cp_unknownreference"),
      ).rejects.toMatchObject({ code: "PAYMENT_NOT_FOUND" });
    });
  });
});
