import { getCollection } from "../../database/connection.js";
import { toObjectId } from "../../utils/object-id.js";

function serializeNotification(notification) {
  return {
    id: String(notification._id),
    type: notification.type,
    title: notification.title,
    message: notification.message,
    relatedResource: notification.relatedResource
      ? {
          type: notification.relatedResource.type,
          id: String(notification.relatedResource.id),
        }
      : null,
    isRead: notification.isRead === true,
    readAt: notification.readAt?.toISOString?.() ?? null,
    createdAt: notification.createdAt?.toISOString?.() ?? null,
  };
}

function isReadFilter(value) {
  if (value === undefined || value === null) return undefined;
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return undefined;
}

export async function listUserNotifications(userId, query) {
  const filter = { userId };
  const isRead = isReadFilter(query.isRead);
  if (isRead !== undefined) filter.isRead = isRead;
  if (query.type) filter.type = query.type;
  if (query.resourceType) filter["relatedResource.type"] = query.resourceType;

  const notifications = getCollection("notifications");
  const [documents, total, unreadCount] = await Promise.all([
    notifications
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    notifications.countDocuments(filter),
    notifications.countDocuments({ userId, isRead: false }),
  ]);
  return {
    data: documents.map(serializeNotification),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
      hasNextPage: query.page * query.limit < total,
      hasPreviousPage: query.page > 1,
      unreadCount,
    },
  };
}

export async function countUnreadUserNotifications(userId) {
  const unreadCount = await getCollection("notifications").countDocuments({
    userId,
    isRead: false,
  });
  return { unreadCount };
}

export async function markUserNotificationRead(userId, notificationId) {
  const now = new Date();
  const notification = await getCollection("notifications").findOneAndUpdate(
    {
      _id: toObjectId(notificationId, "notificationId"),
      userId,
    },
    {
      $set: { isRead: true, readAt: now, updatedAt: now },
    },
    { returnDocument: "after" },
  );
  return notification ? serializeNotification(notification) : null;
}

export async function markAllUserNotificationsRead(userId) {
  const now = new Date();
  const result = await getCollection("notifications").updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: now, updatedAt: now } },
  );
  return { modifiedCount: result.modifiedCount };
}

export async function deleteUserNotification(userId, notificationId) {
  const notification = await getCollection("notifications").findOneAndDelete({
    _id: toObjectId(notificationId, "notificationId"),
    userId,
  });
  return notification ? serializeNotification(notification) : null;
}
