import type {
  NotificationAudience,
  NotificationItem,
  NotificationResourceType,
} from "./api";

const TYPE_LABELS: Record<string, string> = {
  BOOKING_SUBMITTED: "Booking submitted",
  BOOKING_ACCEPTED: "Booking accepted",
  BOOKING_REJECTED: "Booking rejected",
  BOOKING_CANCELLED: "Booking cancelled",
  BOOKING_REQUEST_RECEIVED: "New booking request",
  EVENT_PREPARATION: "Event preparation",
  EVENT_IN_PROGRESS: "Event in progress",
  EVENT_COMPLETED: "Event completed",
  PAYMENT_SUCCESSFUL: "Payment successful",
  PAYMENT_FAILED: "Payment failed",
  PAYMENT_RECEIVED: "Payment received",
  BOOKING_ISSUE_REPORTED: "Booking investigation",
  BOOKING_ISSUE_RESOLVED: "Booking issue update",
  PAYMENT_ISSUE_REPORTED: "Payment investigation",
  ACCOUNT_CREATED: "Account created",
  ACCOUNT_ROLE_CHANGED: "Account role updated",
  ACCOUNT_STATUS_CHANGED: "Account status updated",
  PACKAGE_MODERATION: "Package moderation",
  PACKAGE_UPDATED: "Package updated",
};

export const RESOURCE_FILTERS: Array<{
  value: "all" | NotificationResourceType;
  label: string;
}> = [
  { value: "all", label: "All resources" },
  { value: "booking", label: "Bookings" },
  { value: "payment", label: "Payments" },
  { value: "package", label: "Packages" },
  { value: "user", label: "Accounts" },
  { value: "category", label: "Categories" },
];

export function notificationTypeLabel(type: string) {
  return TYPE_LABELS[type] ?? "Notification";
}

export function formatNotificationDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatNotificationRelative(
  value: string | null,
  now = Date.now(),
) {
  if (!value) return "Date unavailable";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Date unavailable";
  const diffMinutes = Math.round((now - timestamp) / 60_000);
  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatNotificationDate(value);
}

export function getNotificationTarget(
  audience: NotificationAudience,
  notification: NotificationItem,
): { href: string; label: string } | null {
  const resource = notification.relatedResource;
  if (!resource) return null;
  const id = encodeURIComponent(resource.id);

  if (audience === "customer") {
    if (resource.type === "booking") {
      return {
        href: `/dashboard/customer/bookings/${id}`,
        label: "View booking",
      };
    }
    if (resource.type === "payment") {
      return {
        href: "/dashboard/customer/payments",
        label: "View payments",
      };
    }
    if (resource.type === "package") {
      return { href: `/packages/${id}`, label: "View package" };
    }
    if (resource.type === "user") {
      return {
        href: "/dashboard/customer/profile",
        label: "View profile",
      };
    }
    return null;
  }

  if (audience === "manager") {
    if (resource.type === "booking") {
      return {
        href: `/dashboard/manager/bookings/${id}`,
        label: "View booking",
      };
    }
    if (resource.type === "payment") {
      return {
        href: "/dashboard/manager/payments",
        label: "View payments",
      };
    }
    if (resource.type === "package") {
      return {
        href: `/dashboard/manager/packages/${id}/edit`,
        label: "Manage package",
      };
    }
    if (resource.type === "user") {
      return {
        href: "/dashboard/manager/profile",
        label: "View business profile",
      };
    }
    return null;
  }

  if (resource.type === "booking") {
    return {
      href: `/dashboard/admin/bookings/${id}`,
      label: "Review booking",
    };
  }
  if (resource.type === "payment") {
    return {
      href: `/dashboard/admin/transactions/${id}`,
      label: "Review transaction",
    };
  }
  if (resource.type === "package") {
    return {
      href: `/dashboard/admin/packages/${id}`,
      label: "Review package",
    };
  }
  if (resource.type === "category") {
    return { href: "/dashboard/admin/categories", label: "View categories" };
  }
  return { href: "/dashboard/admin", label: "Open admin dashboard" };
}
