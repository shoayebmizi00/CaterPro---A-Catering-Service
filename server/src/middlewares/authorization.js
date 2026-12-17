import { AppError } from "../utils/app-error.js";

export function requireRole(...allowedRoles) {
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

export function requireOwnership({
  loadResource,
  getOwnerId,
  idParam = "id",
  resourceKey = "resource",
}) {
  if (typeof loadResource !== "function" || typeof getOwnerId !== "function") {
    throw new TypeError("Ownership middleware requires resource resolvers.");
  }

  return async (request, response, next) => {
    const user = request.authenticatedUser;
    if (!user?.id) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
      return;
    }

    const resource = await loadResource(request.params[idParam], request);
    if (!resource) {
      next(new AppError(404, "RESOURCE_NOT_FOUND", "The resource was not found."));
      return;
    }

    if (getOwnerId(resource) !== user.id) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          "You are not allowed to access this resource.",
        ),
      );
      return;
    }

    request[resourceKey] = resource;
    next();
  };
}
