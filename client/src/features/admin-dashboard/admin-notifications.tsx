"use client";

import { NotificationCenter } from "@/features/notifications/notification-center";

export function AdminNotifications() {
  return <NotificationCenter audience="admin" />;
}
