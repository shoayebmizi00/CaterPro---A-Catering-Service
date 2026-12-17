import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insertOne: vi.fn(),
}));

vi.mock("../src/database/indexes.js", () => ({
  registerCollectionIndexes: vi.fn(),
}));
vi.mock("../src/database/connection.js", () => ({
  getCollection: () => ({ insertOne: mocks.insertOne }),
}));

const { createNotificationEvent } =
  await import("../src/services/notifications.js");

describe("notification event service", () => {
  beforeEach(() => {
    mocks.insertOne.mockReset();
    mocks.insertOne.mockResolvedValue({
      insertedId: new ObjectId("66f000000000000000000301"),
    });
  });

  it("writes the customer event and related booking using the provided transaction", async () => {
    const session = {};

    await createNotificationEvent(
      {
        userId: "customer-one",
        type: "BOOKING_ACCEPTED",
        title: "Booking accepted",
        message: "Your catering booking has been accepted.",
        bookingId: "66f000000000000000000201",
      },
      session,
    );

    const [notification, options] = mocks.insertOne.mock.calls[0];
    expect(notification.userId).toBe("customer-one");
    expect(notification.type).toBe("BOOKING_ACCEPTED");
    expect(notification.relatedResource.id).toBeInstanceOf(ObjectId);
    expect(notification.isRead).toBe(false);
    expect(options.session).toBe(session);
  });

  it("rejects unsupported internal notification types", async () => {
    await expect(
      createNotificationEvent({
        userId: "customer-one",
        type: "UNKNOWN_EVENT",
        title: "Unknown",
        message: "Unknown notification",
        bookingId: "66f000000000000000000201",
      }),
    ).rejects.toThrow("Notification event type is not supported.");
    expect(mocks.insertOne).not.toHaveBeenCalled();
  });
});
