import SSLCommerzPayment from "sslcommerz-lts";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";

let sslCommerzClient;

function getSslCommerzClient() {
  assertSslCommerzConfigured();
  if (!sslCommerzClient) {
    sslCommerzClient = new SSLCommerzPayment(
      env.SSLCOMMERZ_STORE_ID,
      env.SSLCOMMERZ_STORE_PASSWORD,
      env.SSLCOMMERZ_IS_LIVE,
    );
  }
  return sslCommerzClient;
}

export function assertSslCommerzConfigured() {
  if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWORD) {
    throw new AppError(
      503,
      "GATEWAY_CONFIGURATION_REQUIRED",
      "SSLCommerz payment processing is not configured.",
    );
  }
}

async function callSslCommerz(operation, operationName) {
  let timeout;
  try {
    const response = await Promise.race([
      operation(),
      new Promise((_, reject) => {
        timeout = setTimeout(() => {
          reject(
            new AppError(
              502,
              "GATEWAY_UNAVAILABLE",
              "SSLCommerz is taking too long to respond. Please try again.",
            ),
          );
        }, env.SSLCOMMERZ_TIMEOUT_MS);
        timeout.unref?.();
      }),
    ]);
    if (response instanceof Error) throw response;
    return response;
  } catch (error) {
    if (error instanceof AppError) throw error;
    logger.error(
      {
        gateway: "sslcommerz",
        operation: operationName,
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "SSLCommerz request failed",
    );
    throw new AppError(
      502,
      "GATEWAY_UNAVAILABLE",
      "SSLCommerz is temporarily unavailable. Please try again.",
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function initializeSslCommerzPayment(data) {
  const response = await callSslCommerz(
    () => getSslCommerzClient().init({ ...data }),
    "init",
  );
  if (response?.status !== "SUCCESS") {
    logger.warn(
      {
        gateway: "sslcommerz",
        operation: "init",
        gatewayStatus: response?.status,
        failedReason: response?.failedreason,
      },
      "SSLCommerz session initialization failed",
    );
    throw new AppError(
      502,
      "GATEWAY_UNAVAILABLE",
      "SSLCommerz could not start a payment session. Please try again.",
    );
  }

  let gatewayUrl;
  try {
    gatewayUrl = new URL(response.GatewayPageURL);
  } catch {
    throw new AppError(
      502,
      "GATEWAY_RESPONSE_INVALID",
      "SSLCommerz returned an invalid payment gateway URL.",
    );
  }
  const expectedHostname = env.SSLCOMMERZ_IS_LIVE
    ? "securepay.sslcommerz.com"
    : "sandbox.sslcommerz.com";
  if (
    gatewayUrl.protocol !== "https:" ||
    gatewayUrl.hostname !== expectedHostname ||
    !gatewayUrl.pathname ||
    gatewayUrl.pathname === "/"
  ) {
    throw new AppError(
      502,
      "GATEWAY_RESPONSE_INVALID",
      "SSLCommerz returned an invalid payment gateway URL.",
    );
  }

  return {
    gatewayPageURL: gatewayUrl.toString(),
    sessionKey:
      typeof response.sessionkey === "string" && response.sessionkey
        ? response.sessionkey
        : null,
  };
}

export async function validateSslCommerzPayment(valId) {
  if (typeof valId !== "string" || !valId.trim()) {
    throw new AppError(
      400,
      "INVALID_GATEWAY_CALLBACK",
      "The SSLCommerz callback is missing a validation reference.",
    );
  }
  const response = await callSslCommerz(
    () => getSslCommerzClient().validate({ val_id: valId.trim() }),
    "validate",
  );
  if (!response || typeof response !== "object" || Array.isArray(response)) {
    throw new AppError(
      502,
      "GATEWAY_RESPONSE_INVALID",
      "SSLCommerz returned an invalid validation response.",
    );
  }
  return response;
}

export async function querySslCommerzTransaction(transactionId) {
  const response = await callSslCommerz(
    () =>
      getSslCommerzClient().transactionQueryByTransactionId({
        tran_id: transactionId,
      }),
    "transaction-query",
  );
  if (Array.isArray(response)) {
    return (
      response.find((entry) => entry?.tran_id === transactionId) ??
      response[0] ??
      null
    );
  }
  if (Array.isArray(response?.element)) {
    return (
      response.element.find((entry) => entry?.tran_id === transactionId) ??
      response.element[0] ??
      null
    );
  }
  if (response && typeof response === "object" && response.tran_id) {
    return response;
  }
  return null;
}
