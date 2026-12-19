"use client";

import { NotificationCenter } from "@/features/notifications/notification-center";

export function CustomerNotifications({
  audience = "customer",
}: {
  audience?: "customer" | "manager";
}) {
  return <NotificationCenter audience={audience} />;
}
