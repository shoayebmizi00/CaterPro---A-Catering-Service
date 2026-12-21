import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { toPaymentMinorUnits } from "./payment-amount.js";
import {
  findBookingByIdForPayment,
  findCustomerBookingForPayment,
  findCustomerSslCommerzPaymentByTransactionId,
  findSslCommerzPaymentByTransactionId,
  recordSslCommerzCallbackMetadata,
  reserveSslCommerzPayment,
  saveSslCommerzSession,
  setSslCommerzPaymentStatus,
  settleSslCommerzPayment,
} from "./payments.repository.js";
import {
  assertSslCommerzConfigured,
  initializeSslCommerzPayment,
  querySslCommerzTransaction,
  validateSslCommerzPayment,
} from "./sslcommerz-provider.js";
import { sslCommerzCallbackSchema } from "./sslcommerz-payments.validation.js";

function clipText(value, maxLength, fallback) {
  const text =
    typeof value === "string"
      ? value.trim()
      : value === null || value === undefined
        ? ""
        : String(value).trim();
  return (text || fallback).slice(0, maxLength);
}

function sanitizeGatewayText(value, maxLength, fallback) {
  const text = clipText(value, maxLength, "");
  const ascii = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!/[A-Za-z0-9]/.test(ascii)) return fallback.slice(0, maxLength);
  return ascii.slice(0, maxLength);
}

function normalizeBangladeshiPhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (/^01\d{9}$/.test(digits)) return digits;
  if (/^8801\d{9}$/.test(digits)) return `0${digits.slice(3)}`;
  return "01700000000";
}

function buildCallbackUrls() {
  const apiBaseUrl = env.API_PUBLIC_URL;
  return {
    success_url: `${apiBaseUrl}/api/v1/payments/sslcommerz/success`,
    fail_url: `${apiBaseUrl}/api/v1/payments/sslcommerz/fail`,
    cancel_url: `${apiBaseUrl}/api/v1/payments/sslcommerz/cancel`,
    ipn_url: `${apiBaseUrl}/api/v1/payments/sslcommerz/ipn`,
  };
}

function buildSslCommerzInitializationData(booking, payment, customer) {
  const location = booking.eventLocation ?? {};
  // SSLCommerz rejects non-ASCII characters in customer and shipping fields.
  const customerName = sanitizeGatewayText(customer.name, 120, "Customer");
  const customerEmail = clipText(customer.email, 120, "customer@example.com");
  const customerPhone = normalizeBangladeshiPhone(customer.phone);
  const addressLine = sanitizeGatewayText(location.addressLine, 120, "Dhaka");
  const venueName = sanitizeGatewayText(location.venueName, 120, addressLine);
  const city = sanitizeGatewayText(location.city, 60, "Dhaka");
  const state = sanitizeGatewayText(location.city, 60, "Dhaka");
  const postcode = sanitizeGatewayText(location.postalCode, 20, "1000");
  const country = sanitizeGatewayText(location.country, 60, "Bangladesh");
  const productName = clipText(
    `CaterPro - ${booking.packageSnapshot?.name ?? "Catering package"}`,
    250,
    "CaterPro booking",
  );
  const productCategory = clipText(
    booking.packageSnapshot?.categoryName,
    60,
    "Catering",
  );

  return {
    total_amount: String(booking.totalAmount),
    currency: "BDT",
    tran_id: payment.transactionId,
    ...buildCallbackUrls(),
    shipping_method: "Courier",
    num_of_item: 1,
    product_name: productName,
    product_category: productCategory,
    productcategory: productCategory,
    product_profile: "general",
    cus_name: customerName,
    cus_email: customerEmail,
    cus_add1: addressLine,
    cus_add2: venueName,
    cus_city: city,
    cus_state: state,
    cus_postcode: postcode,
    cus_country: country,
    cus_phone: customerPhone,
    cus_fax: customerPhone,
    ship_name: customerName,
    ship_add1: addressLine,
    ship_add2: venueName,
    ship_city: city,
    ship_state: state,
    ship_postcode: postcode,
    ship_country: country,
    value_a: String(booking._id),
    value_b: String(payment._id),
  };
}

function parseCallbackPayload(payload) {
  const parsed = sslCommerzCallbackSchema.safeParse(payload);
  if (!parsed.success) {
    throw new AppError(
      400,
      "INVALID_GATEWAY_CALLBACK",
      "The SSLCommerz callback is invalid.",
    );
  }
  return parsed.data;
}

function assertCallbackAmountAndCurrency(payment, booking, payload) {
  const expectedAmount = toPaymentMinorUnits(booking.totalAmount);
  if (toPaymentMinorUnits(payment.amount) !== expectedAmount) {
    throw new AppError(
      422,
      "PAYMENT_AMOUNT_MISMATCH",
      "The stored payment amount does not match the booking total.",
    );
  }
  if (
    payload.currency &&
    payload.currency.toUpperCase() !== String(booking.currency).toUpperCase()
  ) {
    throw new AppError(
      422,
      "PAYMENT_CURRENCY_MISMATCH",
      "The SSLCommerz currency does not match the stored booking currency.",
    );
  }
  if (
    payload.amount &&
    toPaymentMinorUnits(payload.amount, "PAYMENT_AMOUNT_MISMATCH") !==
      expectedAmount
  ) {
    throw new AppError(
      422,
      "PAYMENT_AMOUNT_MISMATCH",
      "The SSLCommerz amount does not match the stored booking total.",
    );
  }
}

function assertValidationMatchesPayment(payment, booking, validation) {
  if (
    validation?.tran_id !== payment.transactionId ||
    !["VALID", "VALIDATED"].includes(
      String(validation?.status ?? "").toUpperCase(),
    )
  ) {
    throw new AppError(
      422,
      "PAYMENT_VERIFICATION_FAILED",
      "SSLCommerz has not confirmed a successful payment.",
    );
  }
  if (
    String(validation.currency ?? "").toUpperCase() !==
    String(booking.currency).toUpperCase()
  ) {
    throw new AppError(
      422,
      "PAYMENT_CURRENCY_MISMATCH",
      "The SSLCommerz currency does not match the stored booking currency.",
    );
  }
  const expectedAmount = toPaymentMinorUnits(booking.totalAmount);
  if (
    toPaymentMinorUnits(validation.amount, "PAYMENT_AMOUNT_MISMATCH") !==
      expectedAmount ||
    toPaymentMinorUnits(payment.amount) !== expectedAmount
  ) {
    throw new AppError(
      422,
      "PAYMENT_AMOUNT_MISMATCH",
      "The SSLCommerz amount does not match the stored booking total.",
    );
  }
}

async function settleVerifiedCallback(
  payment,
  booking,
  payload,
  validation,
  source,
) {
  await recordSslCommerzCallbackMetadata(String(payment._id), {
    valId: payload.val_id || validation.val_id,
    bankTranId: payload.bank_tran_id || validation.bank_tran_id,
    status: validation.status,
    paymentMethod:
      payload.card_type ||
      payload.card_brand ||
      validation.card_type ||
      validation.card_brand ||
      validation.payment_type,
  });
  const result = await settleSslCommerzPayment(String(payment._id), validation, {
    source,
  });
  return {
    paymentId: String(payment._id),
    bookingId: String(payment.bookingId),
    transactionId: payment.transactionId,
    ...result,
  };
}

async function processValidCallback(
  payment,
  booking,
  payload,
  source = "sslcommerz-callback",
) {
  if (payment.paymentStatus === "Paid") {
    return {
      paymentId: String(payment._id),
      bookingId: String(payment.bookingId),
      transactionId: payment.transactionId,
      paymentStatus: "Paid",
      verified: true,
    };
  }
  if (!payload.val_id) {
    throw new AppError(
      400,
      "INVALID_GATEWAY_CALLBACK",
      "The SSLCommerz callback is missing a validation reference.",
    );
  }
  assertCallbackAmountAndCurrency(payment, booking, payload);
  const validation = await validateSslCommerzPayment(payload.val_id);
  assertValidationMatchesPayment(payment, booking, validation);
  return settleVerifiedCallback(
    payment,
    booking,
    payload,
    validation,
    source,
  );
}

async function processNonPaidCallback(
  payment,
  booking,
  payload,
  targetStatus,
  source,
) {
  if (payment.paymentStatus === "Paid") {
    return {
      paymentId: String(payment._id),
      bookingId: String(payment.bookingId),
      transactionId: payment.transactionId,
      paymentStatus: "Paid",
      verified: true,
    };
  }
  if (
    !["Initiated", "PendingVerification"].includes(payment.paymentStatus)
  ) {
    return {
      paymentId: String(payment._id),
      bookingId: String(payment.bookingId),
      transactionId: payment.transactionId,
      paymentStatus: payment.paymentStatus,
      verified: Boolean(payment.verification?.verified),
    };
  }
  assertCallbackAmountAndCurrency(payment, booking, payload);

  const callbackStatus = String(payload.status ?? "").toUpperCase();
  if (["VALID", "VALIDATED", "SUCCESS"].includes(callbackStatus)) {
    throw new AppError(
      422,
      "PAYMENT_VERIFICATION_FAILED",
      "A successful callback cannot be processed as a failed payment.",
    );
  }

  let queriedTransaction = null;
  try {
    queriedTransaction = await querySslCommerzTransaction(
      payment.transactionId,
    );
  } catch (error) {
    logger.warn(
      {
        gateway: "sslcommerz",
        operation: "transaction-query",
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "SSLCommerz transaction query failed during non-paid callback",
    );
  }

  if (queriedTransaction) {
    const queryStatus = String(queriedTransaction.status ?? "").toUpperCase();
    if (["VALID", "VALIDATED", "VALID"].includes(queryStatus)) {
      if (typeof queriedTransaction.val_id === "string" && queriedTransaction.val_id) {
        const validation = await validateSslCommerzPayment(
          queriedTransaction.val_id,
        );
        assertValidationMatchesPayment(payment, booking, validation);
        return settleVerifiedCallback(
          payment,
          booking,
          {
            ...payload,
            val_id: queriedTransaction.val_id,
            bank_tran_id: queriedTransaction.bank_tran_id,
          },
          validation,
          source,
        );
      }
      return {
        paymentId: String(payment._id),
        bookingId: String(payment.bookingId),
        transactionId: payment.transactionId,
        paymentStatus: payment.paymentStatus,
        verified: Boolean(payment.verification?.verified),
      };
    }
  }

  const result = await setSslCommerzPaymentStatus(
    String(payment._id),
    targetStatus,
    {
      providerReference: payload.bank_tran_id || undefined,
      metadata: {
        valId: payload.val_id,
        bankTranId: payload.bank_tran_id,
        status: payload.status,
        paymentMethod:
          payload.card_type || payload.card_brand || payload.payment_type,
      },
      source,
    },
  );
  return {
    paymentId: String(payment._id),
    bookingId: String(payment.bookingId),
    transactionId: payment.transactionId,
    ...result,
  };
}

async function loadPaymentContext(payload) {
  const payment = await findSslCommerzPaymentByTransactionId(payload.tran_id);
  if (!payment) {
    throw new AppError(
      400,
      "INVALID_GATEWAY_CALLBACK",
      "The SSLCommerz callback does not reference a known payment.",
    );
  }
  const booking = await findBookingByIdForPayment(payment.bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "Booking not found.");
  }
  return { payment, booking };
}

export async function createCustomerSslCommerzPaymentSession(
  customer,
  bookingId,
) {
  assertSslCommerzConfigured();
  const booking = await findCustomerBookingForPayment(customer.id, bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "Booking not found.");
  }
  if (booking.paymentStatus === "Paid") {
    throw new AppError(
      409,
      "PAYMENT_ALREADY_PAID",
      "This booking has already been paid.",
    );
  }
  if (
    booking.bookingStatus !== "Completed" ||
    booking.paymentStatus !== "Unpaid"
  ) {
    throw new AppError(
      422,
      "PAYMENT_NOT_ELIGIBLE",
      "Only completed, unpaid bookings are eligible for payment.",
    );
  }
  if (String(booking.currency).toUpperCase() !== "BDT") {
    throw new AppError(
      422,
      "PAYMENT_CURRENCY_MISMATCH",
      "SSLCommerz currently supports BDT booking payments only.",
    );
  }

  const amount = toPaymentMinorUnits(booking.totalAmount);
  const payment = await reserveSslCommerzPayment(booking, customer.id);
  if (payment.paymentStatus === "Paid") {
    throw new AppError(
      409,
      "PAYMENT_ALREADY_PAID",
      "This booking has already been paid.",
    );
  }
  if (
    payment.provider !== "SSLCommerz" ||
    payment.customerId !== customer.id ||
    String(payment.bookingId) !== String(booking._id) ||
    toPaymentMinorUnits(payment.amount) !== amount
  ) {
    throw new AppError(
      409,
      "DUPLICATE_PAYMENT_SESSION",
      "The existing payment record does not match this booking.",
    );
  }

  const initializationData = buildSslCommerzInitializationData(
    booking,
    payment,
    customer,
  );
  let session;
  try {
    session = await initializeSslCommerzPayment(initializationData);
  } catch (error) {
    if (error instanceof AppError) throw error;
    logger.error(
      {
        gateway: "sslcommerz",
        operation: "init",
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "SSLCommerz session creation failed",
    );
    throw new AppError(
      502,
      "GATEWAY_UNAVAILABLE",
      "SSLCommerz is temporarily unavailable. Please try again.",
    );
  }

  await saveSslCommerzSession(String(payment._id), {
    sessionKey: session.sessionKey,
    redirectUrl: session.gatewayPageURL,
  });

  return {
    paymentId: String(payment._id),
    transactionId: payment.transactionId,
    provider: "SSLCommerz",
    amount: String(booking.totalAmount),
    currency: String(booking.currency).toUpperCase(),
    redirectUrl: session.gatewayPageURL,
    expiresAt: null,
  };
}

export async function processSslCommerzSuccessCallback(
  rawPayload,
  { source = "sslcommerz-success-callback" } = {},
) {
  const payload = parseCallbackPayload(rawPayload);
  const { payment, booking } = await loadPaymentContext(payload);
  return processValidCallback(payment, booking, payload, source);
}

export async function processSslCommerzFailureCallback(
  rawPayload,
  { targetStatus = "Failed", source = "sslcommerz-fail-callback" } = {},
) {
  const payload = parseCallbackPayload(rawPayload);
  const { payment, booking } = await loadPaymentContext(payload);
  return processNonPaidCallback(payment, booking, payload, targetStatus, source);
}

export async function processSslCommerzCallback(
  rawPayload,
  { source = "sslcommerz-callback" } = {},
) {
  const payload = parseCallbackPayload(rawPayload);
  const { payment, booking } = await loadPaymentContext(payload);
  const status = String(payload.status ?? "").toUpperCase();
  if (["VALID", "VALIDATED", "SUCCESS"].includes(status)) {
    return processValidCallback(payment, booking, payload, source);
  }
  if (["FAILED", "INVALID"].includes(status)) {
    return processNonPaidCallback(
      payment,
      booking,
      payload,
      "Failed",
      source,
    );
  }
  if (["CANCELLED", "CANCELED"].includes(status)) {
    return processNonPaidCallback(
      payment,
      booking,
      payload,
      "Cancelled",
      source,
    );
  }
  if (payload.val_id) {
    return processValidCallback(payment, booking, payload, source);
  }
  return {
    paymentId: String(payment._id),
    bookingId: String(payment.bookingId),
    transactionId: payment.transactionId,
    paymentStatus: payment.paymentStatus,
    verified: Boolean(payment.verification?.verified),
  };
}

export async function verifyCustomerSslCommerzPayment(customerId, tranId) {
  const payment = await findCustomerSslCommerzPaymentByTransactionId(
    customerId,
    tranId,
  );
  if (!payment) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
  }
  if (payment.paymentStatus === "Paid") {
    return { paymentStatus: "Paid", verified: true };
  }
  if (["Failed", "Cancelled", "Expired"].includes(payment.paymentStatus)) {
    return { paymentStatus: payment.paymentStatus, verified: false };
  }

  const booking = await findBookingByIdForPayment(payment.bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "Booking not found.");
  }

  if (payment.gatewayValId) {
    const validation = await validateSslCommerzPayment(payment.gatewayValId);
    assertValidationMatchesPayment(payment, booking, validation);
    return settleVerifiedCallback(
      payment,
      booking,
      { val_id: payment.gatewayValId },
      validation,
      "sslcommerz-verification",
    );
  }

  const queriedTransaction = await querySslCommerzTransaction(
    payment.transactionId,
  );
  if (queriedTransaction) {
    const queryStatus = String(queriedTransaction.status ?? "").toUpperCase();
    if (
      ["VALID", "VALIDATED"].includes(queryStatus) &&
      typeof queriedTransaction.val_id === "string" &&
      queriedTransaction.val_id
    ) {
      const validation = await validateSslCommerzPayment(
        queriedTransaction.val_id,
      );
      assertValidationMatchesPayment(payment, booking, validation);
      return settleVerifiedCallback(
        payment,
        booking,
        {
          tran_id: payment.transactionId,
          val_id: queriedTransaction.val_id,
          bank_tran_id: queriedTransaction.bank_tran_id,
          status: queriedTransaction.status,
        },
        validation,
        "sslcommerz-verification",
      );
    }
    if (["FAILED", "INVALID"].includes(queryStatus)) {
      const result = await setSslCommerzPaymentStatus(
        String(payment._id),
        "Failed",
        {
          metadata: { status: queriedTransaction.status },
          source: "sslcommerz-verification",
        },
      );
      return {
        paymentId: String(payment._id),
        bookingId: String(payment.bookingId),
        transactionId: payment.transactionId,
        ...result,
      };
    }
    if (["CANCELLED", "CANCELED"].includes(queryStatus)) {
      const result = await setSslCommerzPaymentStatus(
        String(payment._id),
        "Cancelled",
        {
          metadata: { status: queriedTransaction.status },
          source: "sslcommerz-verification",
        },
      );
      return {
        paymentId: String(payment._id),
        bookingId: String(payment.bookingId),
        transactionId: payment.transactionId,
        ...result,
      };
    }
  }

  return {
    paymentStatus: payment.paymentStatus,
    verified: Boolean(payment.verification?.verified),
  };
}
