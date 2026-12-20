import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { createNotificationEvent } from "../../services/notifications.js";
import { recordAdminAudit } from "./audit.repository.js";
import {
  approveManagerAccount,
  findAdminUserById,
  insertManagerAccount,
  listAdminUsers,
  reviewManagerApplication,
  updateUserRole,
  updateUserStatus,
} from "./users.repository.js";

async function notifyAccountModeration(event) {
  try {
    await createNotificationEvent(event);
  } catch (error) {
    logger.warn(
      { error, notificationType: event.type },
      "Account moderation notification could not be persisted",
    );
  }
}

export function searchAdminUsers(query) {
  return listAdminUsers(query);
}

export async function getAdminUser(userId) {
  const user = await findAdminUserById(userId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  }
  return user;
}

export async function changeUserRole({ userId, role, actorId }) {
  const user = await updateUserRole(userId, role, actorId);

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  }

  logger.info(
    { actorId, targetUserId: userId, role },
    "Administrator changed a user role",
  );
  await notifyAccountModeration({
    userId: user.id,
    type: "ACCOUNT_ROLE_CHANGED",
    title: "Account role updated",
    message: `An administrator updated your account role to ${user.role}.`,
    relatedResource: { type: "user", id: user.id },
    dedupeKey: `ACCOUNT_ROLE_CHANGED:${user.id}:${user.role}:${user.updatedAt ?? Date.now()}`,
  });
  return user;
}

export async function changeUserStatus({ userId, status, actorId }) {
  const user = await updateUserStatus(userId, status, actorId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  }

  logger.info(
    { actorId, targetUserId: userId, status },
    "Administrator changed a user status",
  );
  await notifyAccountModeration({
    userId: user.id,
    type: "ACCOUNT_STATUS_CHANGED",
    title:
      user.status === "active" ? "Account reactivated" : "Account deactivated",
    message:
      user.status === "active"
        ? "An administrator reactivated your CaterPro account."
        : "An administrator deactivated your CaterPro account. Contact support if you need help.",
    relatedResource: { type: "user", id: user.id },
    dedupeKey: `ACCOUNT_STATUS_CHANGED:${user.id}:${user.status}:${user.updatedAt ?? Date.now()}`,
  });
  return user;
}

export async function approveUserAsManager({ userId, actorId }) {
  const user = await approveManagerAccount(userId, actorId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  }
  logger.info(
    { actorId, targetUserId: userId },
    "Administrator approved a Manager account",
  );
  await notifyAccountModeration({
    userId: user.id,
    type: "ACCOUNT_ROLE_CHANGED",
    title: "Manager account approved",
    message:
      "Your CaterPro account was approved as a catering manager. Sign in to your manager dashboard to get started.",
    relatedResource: { type: "user", id: user.id },
    dedupeKey: `ACCOUNT_ROLE_CHANGED:${user.id}:${user.role}:${user.updatedAt ?? Date.now()}`,
  });
  return user;
}

export async function reviewManagerApplicationRequest({
  userId,
  decision,
  actorId,
}) {
  const user = await reviewManagerApplication(userId, decision, actorId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  }

  logger.info(
    { actorId, targetUserId: userId, decision },
    "Administrator reviewed a manager application",
  );
  await notifyAccountModeration({
    userId: user.id,
    type:
      decision === "approved"
        ? "MANAGER_APPLICATION_APPROVED"
        : "MANAGER_APPLICATION_REJECTED",
    title:
      decision === "approved"
        ? "Manager application approved"
        : "Manager application not approved",
    message:
      decision === "approved"
        ? "Your application was approved. Sign in to access your manager dashboard."
        : "Your manager application was not approved. Your account remains a Customer account.",
    relatedResource: { type: "user", id: user.id },
    dedupeKey: `MANAGER_APPLICATION_${decision}:${user.id}:${user.updatedAt ?? Date.now()}`,
  });
  return user;
}

export async function createManagerAccount({
  name,
  email,
  password,
  phone,
  actorId,
}) {
  const created = await insertManagerAccount({ name, email, password, phone });
  if (created.duplicate) {
    throw new AppError(
      409,
      "DUPLICATE_EMAIL",
      "An account with this email already exists.",
    );
  }

  const user = await findAdminUserById(created.userId);
  logger.info(
    { actorId, targetUserId: created.userId },
    "Administrator created a Manager account",
  );
  await recordAdminAudit({
    actorId,
    action: "MANAGER_ACCOUNT_CREATED",
    resourceType: "user",
    resourceId: created.userId,
    details: { role: "manager" },
  });
  if (user) {
    await notifyAccountModeration({
      userId: user.id,
      type: "ACCOUNT_CREATED",
      title: "Manager account created",
      message:
        "An administrator created your CaterPro manager account. Sign in to complete your business profile.",
      relatedResource: { type: "user", id: user.id },
      dedupeKey: `ACCOUNT_CREATED:${user.id}`,
    });
  }
  return user;
}
