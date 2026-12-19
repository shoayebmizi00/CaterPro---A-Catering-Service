import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createNotificationEvent: vi.fn(),
}));

vi.mock("../src/services/notifications.js", () => mocks);

const { createPaymentOutcomeNotifications } =
  await import("../src/modules/payments/payment-notifications.js");

const paymentId = "66f000000000000000000501";
const session = { transaction: true };

describe("payment outcome notifications", () => {
  beforeEach(() => {
    mocks.createNotificationEvent.mockReset();
    mocks.createNotificationEvent.mockResolvedValue({ id: "notification" });
  });

  it("notifies the customer, manager, and active admins after a verified successful payment", async () => {
    const result = await createPaymentOutcomeNotifications(
      {
        paymentId,
        customerId: "customer-one",
        managerId: "manager-one",
        paymentStatus: "Paid",
        amount: "1250.00",
        currency: "BDT",
        packageName: "Garden Feast",
      },
      session,
    );

    expect(mocks.createNotificationEvent).toHaveBeenCalledTimes(3);
    expect(mocks.createNotificationEvent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        userId: "customer-one",
        type: "PAYMENT_SUCCESSFUL",
        paymentId,
        message: expect.stringContaining("1250.00 BDT"),
      }),
      session,
    );
    expect(mocks.createNotificationEvent).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        userId: "manager-one",
        type: "PAYMENT_RECEIVED",
        paymentId,
      }),
      session,
    );
    expect(mocks.createNotificationEvent).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        recipientRole: "admin",
        type: "PAYMENT_RECEIVED",
        paymentId,
      }),
      session,
    );
    expect(result).toHaveLength(3);
  });

  it("notifies the customer and admins, but not the manager, after a failed payment", async () => {
    const result = await createPaymentOutcomeNotifications(
      {
        paymentId,
        customerId: "customer-one",
        managerId: "manager-one",
        paymentStatus: "Failed",
        amount: "1250.00",
        currency: "BDT",
        packageName: "Garden Feast",
      },
      session,
    );

    expect(mocks.createNotificationEvent).toHaveBeenCalledTimes(2);
    expect(mocks.createNotificationEvent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        userId: "customer-one",
        type: "PAYMENT_FAILED",
        paymentId,
      }),
      session,
    );
    expect(mocks.createNotificationEvent).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        recipientRole: "admin",
        type: "PAYMENT_FAILED",
        paymentId,
      }),
      session,
    );
    expect(
      mocks.createNotificationEvent.mock.calls.some(
        ([event]) => event.userId === "manager-one",
      ),
    ).toBe(false);
    expect(result).toHaveLength(2);
  });

  it("does not notify for pending or in-progress payment states", async () => {
    for (const paymentStatus of [
      "Initiated",
      "PendingVerification",
      "Refunded",
    ]) {
      const result = await createPaymentOutcomeNotifications({
        paymentId,
        customerId: "customer-one",
        managerId: "manager-one",
        paymentStatus,
      });
      expect(result).toEqual([]);
    }
    expect(mocks.createNotificationEvent).not.toHaveBeenCalled();
  });

  it("uses the payment ID on retries so notification dedupe stays idempotent", async () => {
    const event = {
      paymentId,
      customerId: "customer-one",
      managerId: "manager-one",
      paymentStatus: "Paid",
      amount: "500.00",
      currency: "BDT",
      packageName: "Garden Feast",
    };

    await createPaymentOutcomeNotifications(event);
    await createPaymentOutcomeNotifications(event);

    const firstAttemptKeys = mocks.createNotificationEvent.mock.calls
      .slice(0, 3)
      .map(([notification]) => notification.type + notification.paymentId);
    const retryKeys = mocks.createNotificationEvent.mock.calls
      .slice(3)
      .map(([notification]) => notification.type + notification.paymentId);
    expect(retryKeys).toEqual(firstAttemptKeys);
    expect(
      mocks.createNotificationEvent.mock.calls.every(
        ([notification]) => notification.dedupeKey === undefined,
      ),
    ).toBe(true);
  });
});
