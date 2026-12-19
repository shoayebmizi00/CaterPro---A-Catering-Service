import {
  apiRequest,
  authenticatedApiRequest,
  type ApiSuccessEnvelope,
} from "@/lib/api-client";

export type NotificationAudience = "customer" | "manager" | "admin";
export type NotificationResourceType =
  "booking" | "payment" | "user" | "package" | "category";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  relatedResource: {
    type: NotificationResourceType;
    id: string;
  } | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string | null;
}

export const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

export function fetchNotifications(query: {
  page: number;
  limit?: number;
  isRead?: string;
  type?: string;
  resourceType?: string;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<NotificationItem[]>> {
  const search = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit ?? 10),
  });
  if (query.isRead) search.set("isRead", query.isRead);
  if (query.type) search.set("type", query.type);
  if (query.resourceType) search.set("resourceType", query.resourceType);
  return authenticatedApiRequest(`/notifications?${search.toString()}`, {
    signal: query.signal,
  });
}

export function fetchUnreadNotificationCount(signal?: AbortSignal) {
  return apiRequest<{ unreadCount: number }>("/notifications/unread-count", {
    signal,
  });
}

export function markNotificationRead(notificationId: string) {
  return apiRequest<NotificationItem>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: "PATCH" },
  );
}

export function markAllNotificationsRead() {
  return apiRequest<{ modifiedCount: number }>("/notifications/read-all", {
    method: "PATCH",
  });
}

export function deleteNotification(notificationId: string) {
  return apiRequest<{ id: string; deleted: boolean }>(
    `/notifications/${encodeURIComponent(notificationId)}`,
    { method: "DELETE" },
  );
}
