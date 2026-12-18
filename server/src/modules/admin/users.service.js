import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { recordAdminAudit } from "./audit.repository.js";
import {
  approveManagerAccount,
  findAdminUserById,
  insertManagerAccount,
  listAdminUsers,
  updateUserRole,
  updateUserStatus,
} from "./users.repository.js";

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

  logger.info({ actorId, targetUserId: userId, role }, "Administrator changed a user role");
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
    details: { email, role: "manager" },
  });
  return user;
}
