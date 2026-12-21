import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { sendSuccess } from "../../utils/api-response.js";
import { AppError } from "../../utils/app-error.js";
import {
  createCustomerSslCommerzPaymentSession,
  processSslCommerzCallback,
  processSslCommerzFailureCallback,
  processSslCommerzSuccessCallback,
  verifyCustomerSslCommerzPayment,
} from "./sslcommerz-payments.service.js";

function clientOrigin() {
  return env.CLIENT_ORIGINS[0] ?? "http://localhost:3000";
}

function safeTransactionReference(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value)
    ? value
    : undefined;
}

function customerBookingUrl(bookingId, params = {}) {
  const url = new URL(
    `/dashboard/customer/bookings/${encodeURIComponent(bookingId)}`,
    clientOrigin(),
  );
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

function customerBookingsUrl(params = {}) {
  const url = new URL("/dashboard/customer/bookings", clientOrigin());
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

export async function createSslCommerzPaymentSessionController(
  request,
  response,
) {
  const result = await createCustomerSslCommerzPaymentSession(
    request.authenticatedUser,
    request.validated.params.id,
  );
  sendSuccess(response, 201, "SSLCommerz payment session created.", result);
}

export async function verifySslCommerzPaymentController(request, response) {
  const result = await verifyCustomerSslCommerzPayment(
    request.authenticatedUser.id,
    request.validated.body.tranId,
  );
  sendSuccess(response, 200, "SSLCommerz payment status retrieved.", {
    paymentStatus: result.paymentStatus,
    verified: result.verified,
  });
}

export async function sslCommerzSuccessController(request, response) {
  const tranId = safeTransactionReference(request.body?.tran_id);
  try {
    const result = await processSslCommerzSuccessCallback(request.body);
    response.redirect(
      303,
      customerBookingUrl(result.bookingId, {
        payment:
          result.paymentStatus === "Paid" && result.verified
            ? "success"
            : "pending",
        tran_id: result.transactionId,
      }),
    );
  } catch (error) {
    logger.warn(
      {
        gateway: "sslcommerz",
        operation: "success-callback",
        errorCode: error instanceof AppError ? error.code : undefined,
      },
      "SSLCommerz success callback could not be verified",
    );
    response.redirect(
      303,
      customerBookingsUrl({
        payment: "pending",
        ...(tranId ? { tran_id: tranId } : {}),
      }),
    );
  }
}

async function handleFailureRedirect(
  request,
  response,
  { targetStatus, source, redirectPayment },
) {
  const tranId = safeTransactionReference(request.body?.tran_id);
  try {
    const result = await processSslCommerzFailureCallback(request.body, {
      targetStatus,
      source,
    });
    const payment =
      result.paymentStatus === "Paid" && result.verified
        ? "success"
        : result.paymentStatus === "Cancelled"
          ? "cancelled"
          : redirectPayment;
    response.redirect(
      303,
      customerBookingUrl(result.bookingId, {
        payment,
        tran_id: result.transactionId,
      }),
    );
  } catch (error) {
    logger.warn(
      {
        gateway: "sslcommerz",
        operation: source,
        errorCode: error instanceof AppError ? error.code : undefined,
      },
      "SSLCommerz failure callback could not be processed",
    );
    response.redirect(
      303,
      customerBookingsUrl({
        payment: redirectPayment,
        ...(tranId ? { tran_id: tranId } : {}),
      }),
    );
  }
}

export async function sslCommerzFailController(request, response) {
  return handleFailureRedirect(request, response, {
    targetStatus: "Failed",
    source: "sslcommerz-fail-callback",
    redirectPayment: "failed",
  });
}

export async function sslCommerzCancelController(request, response) {
  return handleFailureRedirect(request, response, {
    targetStatus: "Cancelled",
    source: "sslcommerz-cancel-callback",
    redirectPayment: "cancelled",
  });
}

export async function sslCommerzIpnController(request, response) {
  await processSslCommerzCallback(request.body, {
    source: "sslcommerz-ipn",
  });
  sendSuccess(response, 200, "SSLCommerz IPN processed.", {
    accepted: true,
  });
}

export async function sslCommerzCallbackController(request, response) {
  await processSslCommerzCallback(request.body, {
    source: "sslcommerz-callback",
  });
  sendSuccess(response, 200, "SSLCommerz callback processed.", {
    accepted: true,
  });
}
