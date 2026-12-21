import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  init: vi.fn(),
  validate: vi.fn(),
  transactionQueryByTransactionId: vi.fn(),
  constructorArgs: null,
}));

vi.mock("sslcommerz-lts", () => ({
  default: class MockSSLCommerzPayment {
    constructor(...args) {
      state.constructorArgs = args;
      this.init = state.init;
      this.validate = state.validate;
      this.transactionQueryByTransactionId =
        state.transactionQueryByTransactionId;
    }
  },
}));

const {
  initializeSslCommerzPayment,
  querySslCommerzTransaction,
  validateSslCommerzPayment,
} = await import("../src/modules/payments/sslcommerz-provider.js");

const initializationData = {
  total_amount: "60000.00",
  currency: "BDT",
  tran_id: "cp_provider_test",
};

describe("SSLCommerz provider wrapper", () => {
  beforeEach(() => {
    state.init.mockReset();
    state.validate.mockReset();
    state.transactionQueryByTransactionId.mockReset();
  });

  it("returns the validated sandbox gateway URL and session key", async () => {
    state.init.mockResolvedValueOnce({
      status: "SUCCESS",
      sessionkey: "SESSION123",
      GatewayPageURL:
        "https://sandbox.sslcommerz.com/EasyCheckOut/test-cp_provider_test",
    });

    const result = await initializeSslCommerzPayment(initializationData);

    expect(state.init).toHaveBeenCalledWith(initializationData);
    expect(result).toEqual({
      gatewayPageURL:
        "https://sandbox.sslcommerz.com/EasyCheckOut/test-cp_provider_test",
      sessionKey: "SESSION123",
    });
  });

  it("maps gateway initialization failures to a 502 GATEWAY_UNAVAILABLE error", async () => {
    state.init.mockResolvedValueOnce({
      status: "FAILED",
      failedreason: "Store Password credential mismatch.",
    });

    await expect(
      initializeSslCommerzPayment(initializationData),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "GATEWAY_UNAVAILABLE",
    });
  });

  it("rejects untrusted or non-HTTPS gateway URLs", async () => {
    state.init.mockResolvedValueOnce({
      status: "SUCCESS",
      GatewayPageURL: "https://evil.example.com/EasyCheckOut/test",
    });
    await expect(
      initializeSslCommerzPayment(initializationData),
    ).rejects.toMatchObject({ code: "GATEWAY_RESPONSE_INVALID" });

    state.init.mockResolvedValueOnce({
      status: "SUCCESS",
      GatewayPageURL: "http://sandbox.sslcommerz.com/EasyCheckOut/test",
    });
    await expect(
      initializeSslCommerzPayment(initializationData),
    ).rejects.toMatchObject({ code: "GATEWAY_RESPONSE_INVALID" });

    state.init.mockResolvedValueOnce({
      status: "SUCCESS",
      GatewayPageURL: "https://sandbox.sslcommerz.com/",
    });
    await expect(
      initializeSslCommerzPayment(initializationData),
    ).rejects.toMatchObject({ code: "GATEWAY_RESPONSE_INVALID" });
  });

  it("validates a callback reference through the SSLCommerz validate API", async () => {
    state.validate.mockResolvedValueOnce({
      status: "VALID",
      tran_id: "cp_provider_test",
      val_id: "val_123",
      amount: "60000.00",
      currency: "BDT",
    });

    const result = await validateSslCommerzPayment("val_123");

    expect(state.validate).toHaveBeenCalledWith({ val_id: "val_123" });
    expect(result.status).toBe("VALID");

    await expect(validateSslCommerzPayment("")).rejects.toMatchObject({
      code: "INVALID_GATEWAY_CALLBACK",
    });
    expect(state.validate).toHaveBeenCalledTimes(1);
  });

  it("finds a transaction by reference from array or wrapped responses", async () => {
    state.transactionQueryByTransactionId.mockResolvedValueOnce({
      element: [
        { tran_id: "other", status: "FAILED" },
        { tran_id: "cp_provider_test", status: "VALID", val_id: "val_123" },
      ],
    });

    expect(await querySslCommerzTransaction("cp_provider_test")).toEqual(
      expect.objectContaining({
        tran_id: "cp_provider_test",
        status: "VALID",
      }),
    );

    state.transactionQueryByTransactionId.mockResolvedValueOnce([]);
    expect(await querySslCommerzTransaction("cp_missing")).toBeNull();
  });
});
