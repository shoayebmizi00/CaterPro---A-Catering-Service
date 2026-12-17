import { AppError } from "../utils/app-error.js";

export function authorizeRoles(...allowedRoles) {
  return (request, response, next) => {
    const user = request.authenticatedUser;
    if (!user?.id) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          "You are not allowed to perform this action.",
        ),
      );
      return;
    }

    next();
  };
}
