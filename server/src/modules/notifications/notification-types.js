export const NOTIFICATION_TYPES = Object.freeze([
  "BOOKING_SUBMITTED",
  "BOOKING_ACCEPTED",
  "BOOKING_REJECTED",
  "BOOKING_CANCELLED",
  "BOOKING_REQUEST_RECEIVED",
  "EVENT_PREPARATION",
  "EVENT_IN_PROGRESS",
  "EVENT_COMPLETED",
  "PAYMENT_SUCCESSFUL",
  "PAYMENT_FAILED",
  "PAYMENT_RECEIVED",
  "BOOKING_ISSUE_REPORTED",
  "BOOKING_ISSUE_RESOLVED",
  "PAYMENT_ISSUE_REPORTED",
  "ACCOUNT_CREATED",
  "ACCOUNT_ROLE_CHANGED",
  "ACCOUNT_STATUS_CHANGED",
  "MANAGER_APPLICATION_APPROVED",
  "MANAGER_APPLICATION_REJECTED",
  "PACKAGE_MODERATION",
  "PACKAGE_UPDATED",
]);

export const RELATED_RESOURCE_TYPES = Object.freeze([
  "booking",
  "payment",
  "user",
  "package",
  "category",
]);

export const NOTIFICATION_RECIPIENT_ROLES = Object.freeze([
  "customer",
  "manager",
  "admin",
]);

export const notificationTypeSet = new Set(NOTIFICATION_TYPES);
export const relatedResourceTypeSet = new Set(RELATED_RESOURCE_TYPES);
export const notificationRecipientRoleSet = new Set(
  NOTIFICATION_RECIPIENT_ROLES,
);
