import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insertOne: vi.fn(),
  findOne: vi.fn(),
  usersFind: vi.fn(),
}));

vi.mock("../src/database/indexes.js", () => ({
  registerCollectionIndexes: vi.fn(),
}));
vi.mock("../src/database/connection.js", () => ({
  getCollection: (name) => {
    if (name === "users") {
      return { find: mocks.usersFind };
    }
    return { insertOne: mocks.insertOne, findOne: mocks.findOne };
  },
}));

const { createNotificationEvent } =
  await import("../src/services/notifications.js");

const bookingId = "66f000000000000000000201";
const existingNotificationId = new ObjectId("66f000000000000000000301");

describe("notification event service", () => {
  beforeEach(() => {
    mocks.insertOne.mockReset();
    mocks.findOne.mockReset();
    mocks.usersFind.mockReset();
    mocks.findOne.mockResolvedValue(null);
    mocks.insertOne.mockResolvedValue({
      insertedId: existingNotificationId,
    });
  });

  it("writes the customer event and related booking using the provided transaction", async () => {
    const session = {};

    const result = await createNotificationEvent(
      {
        userId: "customer-one",
        type: "BOOKING_ACCEPTED",
        title: "Booking accepted",
        message: "Your catering booking has been accepted.",
        bookingId,
      },
      session,
    );

    const [notification, options] = mocks.insertOne.mock.calls[0];
    expect(notification.userId).toBe("customer-one");
    expect(notification.type).toBe("BOOKING_ACCEPTED");
    expect(notification.relatedResource.id).toBeInstanceOf(ObjectId);
    expect(notification.dedupeKey).toBe(
      `BOOKING_ACCEPTED:booking:${bookingId}`,
    );
    expect(notification.isRead).toBe(false);
    expect(options.session).toBe(session);
    expect(result).toMatchObject({
      id: String(existingNotificationId),
      duplicate: false,
    });
  });

  it("returns the existing notification instead of inserting on a retried event", async () => {
    mocks.findOne.mockResolvedValue({
      _id: existingNotificationId,
      userId: "customer-one",
      type: "PAYMENT_SUCCESSFUL",
      title: "Payment successful",
      message: "Payment confirmed.",
      dedupeKey: "payment-event-1",
      relatedResource: {
        type: "payment",
        id: new ObjectId("66f000000000000000000501"),
      },
      isRead: false,
      createdAt: new Date("2026-12-19T10:00:00.000Z"),
    });

    const result = await createNotificationEvent({
      userId: "customer-one",
      type: "PAYMENT_SUCCESSFUL",
      title: "Payment successful",
      message: "Payment confirmed.",
      paymentId: "66f000000000000000000501",
      dedupeKey: "payment-event-1",
    });

    expect(mocks.findOne).toHaveBeenCalledWith(
      { userId: "customer-one", dedupeKey: "payment-event-1" },
      undefined,
    );
    expect(mocks.insertOne).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      id: String(existingNotificationId),
      duplicate: true,
    });
  });

  it("recovers from a concurrent duplicate insert using the unique dedupe index", async () => {
    mocks.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        _id: existingNotificationId,
        userId: "customer-one",
        type: "BOOKING_SUBMITTED",
        title: "Booking request submitted",
        message: "Submitted.",
        dedupeKey: "retry-key",
        relatedResource: { type: "booking", id: new ObjectId(bookingId) },
        isRead: false,
        createdAt: new Date("2026-12-19T10:00:00.000Z"),
      });
    mocks.insertOne.mockRejectedValueOnce({ code: 11000 });

    const result = await createNotificationEvent({
      userId: "customer-one",
      type: "BOOKING_SUBMITTED",
      title: "Booking request submitted",
      message: "Submitted.",
      bookingId,
      dedupeKey: "retry-key",
    });

    expect(mocks.insertOne).toHaveBeenCalledOnce();
    expect(result.duplicate).toBe(true);
    expect(result.id).toBe(String(existingNotificationId));
  });

  it("resolves active administrators for admin broadcast events", async () => {
    const cursor = {
      toArray: vi.fn().mockResolvedValue([
        { _id: new ObjectId("66f000000000000000000101") },
        { _id: new ObjectId("66f000000000000000000102") },
      ]),
    };
    mocks.usersFind.mockReturnValue(cursor);

    const result = await createNotificationEvent({
      recipientRole: "admin",
      type: "BOOKING_REQUEST_RECEIVED",
      title: "New booking request",
      message: "A new booking needs review.",
      bookingId,
    });

    expect(mocks.usersFind).toHaveBeenCalledWith(
      { role: "admin", status: { $ne: "inactive" } },
      expect.objectContaining({ projection: { _id: 1 } }),
    );
    expect(mocks.insertOne).toHaveBeenCalledTimes(2);
    expect(result).toHaveLength(2);
    expect(mocks.insertOne.mock.calls[0][0].userId).toBe(
      "66f000000000000000000101",
    );
  });

  it("supports payment and moderation notification types with safe resources", async () => {
    await createNotificationEvent({
      userId: "customer-one",
      type: "PAYMENT_FAILED",
      title: "Payment failed",
      message: "Your payment could not be confirmed.",
      paymentId: "66f000000000000000000501",
    });
    await createNotificationEvent({
      userId: "customer-one",
      type: "ACCOUNT_STATUS_CHANGED",
      title: "Account deactivated",
      message: "Your account was deactivated.",
      relatedResource: { type: "user", id: "customer-one" },
    });

    expect(mocks.insertOne.mock.calls[0][0]).toMatchObject({
      type: "PAYMENT_FAILED",
      relatedResource: { type: "payment" },
    });
    expect(mocks.insertOne.mock.calls[1][0]).toMatchObject({
      type: "ACCOUNT_STATUS_CHANGED",
      relatedResource: { type: "user", id: "customer-one" },
    });
  });

  it("rejects unsupported types and missing related resources", async () => {
    await expect(
      createNotificationEvent({
        userId: "customer-one",
        type: "UNKNOWN_EVENT",
        title: "Unknown",
        message: "Unknown notification",
        bookingId,
      }),
    ).rejects.toThrow("Notification event type is not supported.");
    await expect(
      createNotificationEvent({
        userId: "customer-one",
        type: "BOOKING_ACCEPTED",
        title: "Booking accepted",
        message: "Your booking has been accepted.",
      }),
    ).rejects.toThrow("Notification event requires a related resource.");
    expect(mocks.insertOne).not.toHaveBeenCalled();
  });
});
