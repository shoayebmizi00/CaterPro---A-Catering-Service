import { toNodeHandler } from "better-auth/node";
import { AppError } from "../utils/app-error.js";
import { createBetterAuth } from "./better-auth.js";

let handler;

export function initializeAuth() {
  if (!handler) {
    handler = toNodeHandler(createBetterAuth());
  }
}

export function handleAuthRequest(request, response, next) {
  if (!handler) {
    next(
      new AppError(
        503,
        "AUTHENTICATION_UNAVAILABLE",
        "Authentication is not available.",
      ),
    );
    return;
  }

  return handler(request, response, next);
}
