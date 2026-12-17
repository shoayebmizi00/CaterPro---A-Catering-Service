import { registerCollectionIndexes } from "../database/indexes.js";
import { getCollection } from "../database/connection.js";
import { toObjectId } from "../utils/object-id.js";

const notificationTypes = new Set([
  "BOOKING_ACCEPTED",
  "BOOKING_REJECTED",
  "EVENT_PREPARATION",
  "EVENT_IN_PROGRESS",
  "EVENT_COMPLETED",
]);

registerCollectionIndexes("notifications", [
  {
    key: { userId: 1, isRead: 1, createdAt: -1 },
    name: "notification_user_unread",
  },
  {
    key: { userId: 1, createdAt: -1 },
    name: "notification_user_history",
  },
  {
    key: { "relatedResource.type": 1, "relatedResource.id": 1 },
    name: "notification_resource",
  },
]);

export async function createNotificationEvent(
  { userId, type, title, message, bookingId },
  session,
) {
  if (!notificationTypes.has(type)) {
    throw new TypeError("Notification event type is not supported.");
  }
  const now = new Date();
  const notification = {
    userId,
    type,
    title,
    message,
    relatedResource: {
      type: "booking",
      id: toObjectId(bookingId, "bookingId"),
    },
    isRead: false,
    readAt: null,
    createdAt: now,
    updatedAt: now,
  };
  const result = await getCollection("notifications").insertOne(
    notification,
    session ? { session } : undefined,
  );
  return { id: String(result.insertedId), ...notification };
}
