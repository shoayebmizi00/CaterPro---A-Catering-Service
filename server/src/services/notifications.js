import { registerCollectionIndexes } from "../database/indexes.js";
import { getCollection } from "../database/connection.js";
import { isObjectId, toObjectId } from "../utils/object-id.js";
import {
  notificationRecipientRoleSet,
  notificationTypeSet,
  relatedResourceTypeSet,
} from "../modules/notifications/notification-types.js";

const OBJECT_ID_RESOURCE_TYPES = new Set([
  "booking",
  "payment",
  "package",
  "category",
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
  {
    key: { userId: 1, dedupeKey: 1 },
    name: "notification_user_dedupe",
    unique: true,
    partialFilterExpression: { dedupeKey: { $type: "string" } },
  },
]);

function normalizeRelatedResource({
  relatedResource,
  bookingId,
  paymentId,
  resourceType,
  resourceId,
}) {
  const type = relatedResource?.type ?? resourceType ?? (bookingId ? "booking" : paymentId ? "payment" : null);
  const id = relatedResource?.id ?? resourceId ?? bookingId ?? paymentId;

  if (!type || id === undefined || id === null || String(id).length === 0) {
    throw new TypeError("Notification event requires a related resource.");
  }
  if (!relatedResourceTypeSet.has(type)) {
    throw new TypeError("Notification related resource type is not supported.");
  }

  if (OBJECT_ID_RESOURCE_TYPES.has(type)) {
    if (!isObjectId(String(id))) {
      throw new TypeError("Notification related resource ID is invalid.");
    }
    return { type, id: toObjectId(String(id), "relatedResourceId") };
  }

  return { type, id: String(id) };
}

function normalizeDedupeKey(dedupeKey, type, relatedResource) {
  const value = dedupeKey ?? `${type}:${relatedResource.type}:${String(relatedResource.id)}`;
  if (typeof value !== "string" || value.trim().length === 0 || value.length > 300) {
    throw new TypeError("Notification dedupe key is invalid.");
  }
  return value.trim();
}

function serializeCreatedNotification(notification) {
  return {
    id: String(notification._id),
    ...notification,
  };
}

async function findExistingNotification(collection, userId, dedupeKey, session) {
  if (typeof collection.findOne !== "function") return null;
  return collection.findOne(
    { userId, dedupeKey },
    session ? { session } : undefined,
  );
}

async function createForRecipientRole(event, session, recipientRole) {
  if (!notificationRecipientRoleSet.has(recipientRole)) {
    throw new TypeError("Notification recipient role is not supported.");
  }

  const users = await getCollection("users")
    .find(
      { role: recipientRole, status: { $ne: "inactive" } },
      {
        ...(session ? { session } : {}),
        projection: { _id: 1 },
      },
    )
    .toArray();

  const notifications = [];
  for (const user of users) {
    const eventWithoutRole = { ...event };
    delete eventWithoutRole.recipientRole;
    notifications.push(
      await createNotificationEvent(
        { ...eventWithoutRole, userId: String(user._id) },
        session,
      ),
    );
  }
  return notifications;
}

export async function createNotificationEvent(event, session) {
  if (!event || typeof event !== "object") {
    throw new TypeError("Notification event is invalid.");
  }

  if (event.recipientRole) {
    return createForRecipientRole(event, session, event.recipientRole);
  }

  const { userId, type, title, message } = event;
  if (typeof userId !== "string" || userId.trim().length === 0) {
    throw new TypeError("Notification recipient is required.");
  }
  if (!notificationTypeSet.has(type)) {
    throw new TypeError("Notification event type is not supported.");
  }
  if (typeof title !== "string" || title.trim().length === 0) {
    throw new TypeError("Notification title is required.");
  }
  if (typeof message !== "string" || message.trim().length === 0) {
    throw new TypeError("Notification message is required.");
  }

  const relatedResource = normalizeRelatedResource(event);
  const dedupeKey = normalizeDedupeKey(
    event.dedupeKey ?? event.idempotencyKey,
    type,
    relatedResource,
  );
  const collection = getCollection("notifications");
  const existing = await findExistingNotification(
    collection,
    userId,
    dedupeKey,
    session,
  );
  if (existing) {
    return { ...serializeCreatedNotification(existing), duplicate: true };
  }

  const now = new Date();
  const notification = {
    userId,
    type,
    title: title.trim(),
    message: message.trim(),
    relatedResource,
    dedupeKey,
    isRead: false,
    readAt: null,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await collection.insertOne(
      notification,
      session ? { session } : undefined,
    );
    return {
      id: String(result.insertedId),
      ...notification,
      duplicate: false,
    };
  } catch (error) {
    if (error?.code === 11000) {
      const duplicate = await findExistingNotification(
        collection,
        userId,
        dedupeKey,
        session,
      );
      if (duplicate) {
        return { ...serializeCreatedNotification(duplicate), duplicate: true };
      }
    }
    throw error;
  }
}
