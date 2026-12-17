import { AppError } from "../utils/app-error.js";

export function requireAuthentication() {
  return (request, response, next) => {
    next(
      new AppError(
        503,
        "AUTHENTICATION_NOT_CONFIGURED",
        "Authentication is not configured for this service.",
      ),
    );
  };
}
