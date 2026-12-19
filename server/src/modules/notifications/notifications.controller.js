import { sendSuccess } from "../../utils/api-response.js";
import {
  countUnreadUserNotifications,
  deleteUserNotification,
  listUserNotifications,
  markAllUserNotificationsRead,
  markUserNotificationRead,
} from "./notifications.repository.js";
import { AppError } from "../../utils/app-error.js";

export async function listNotificationsController(request, response) {
  const result = await listUserNotifications(
    request.authenticatedUser.id,
    request.validated.query,
  );
  sendSuccess(
    response,
    200,
    "Notifications retrieved.",
    result.data,
    result.meta,
  );
}

export async function unreadNotificationCountController(request, response) {
  const result = await countUnreadUserNotifications(
    request.authenticatedUser.id,
  );
  sendSuccess(response, 200, "Unread notification count retrieved.", result);
}

export async function markNotificationReadController(request, response) {
  const notification = await markUserNotificationRead(
    request.authenticatedUser.id,
    request.validated.params.notificationId,
  );
  if (!notification) {
    throw new AppError(
      404,
      "NOTIFICATION_NOT_FOUND",
      "The notification was not found.",
    );
  }
  sendSuccess(response, 200, "Notification marked as read.", notification);
}

export async function markAllNotificationsReadController(request, response) {
  const result = await markAllUserNotificationsRead(
    request.authenticatedUser.id,
  );
  sendSuccess(response, 200, "Notifications marked as read.", result);
}

export async function deleteNotificationController(request, response) {
  const notification = await deleteUserNotification(
    request.authenticatedUser.id,
    request.validated.params.notificationId,
  );
  if (!notification) {
    throw new AppError(
      404,
      "NOTIFICATION_NOT_FOUND",
      "The notification was not found.",
    );
  }
  sendSuccess(response, 200, "Notification deleted.", {
    id: notification.id,
    deleted: true,
  });
}
