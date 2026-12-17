import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { updateUserRole } from "./users.repository.js";

export async function changeUserRole({ userId, role, actorId }) {
  const user = await updateUserRole(userId, role);

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "The user was not found.");
  }

  logger.info(
    { actorId, targetUserId: userId, role },
    "Administrator changed a user role",
  );
  return user;
}
