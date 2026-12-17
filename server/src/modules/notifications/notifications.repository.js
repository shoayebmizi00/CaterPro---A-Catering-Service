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
    isRead: notification.isRead,
    readAt: notification.readAt?.toISOString?.() ?? null,
    createdAt: notification.createdAt?.toISOString?.() ?? null,
  };
}

export async function listUserNotifications(userId, query) {
  const filter = { userId };
  if (query.isRead !== undefined) filter.isRead = query.isRead === "true";
  if (query.type) filter.type = query.type;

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

export async function markUserNotificationRead(userId, notificationId) {
  const notification = await getCollection("notifications").findOneAndUpdate(
    {
      _id: toObjectId(notificationId, "notificationId"),
      userId,
    },
    {
      $set: { isRead: true, readAt: new Date(), updatedAt: new Date() },
    },
    { returnDocument: "after" },
  );
  return notification ? serializeNotification(notification) : null;
}

export async function markAllUserNotificationsRead(userId) {
  const result = await getCollection("notifications").updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: new Date(), updatedAt: new Date() } },
  );
  return { modifiedCount: result.modifiedCount };
}
