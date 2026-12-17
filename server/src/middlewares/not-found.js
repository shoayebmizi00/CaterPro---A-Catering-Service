import { AppError } from "../utils/app-error.js";

export function notFoundHandler(request, response, next) {
  next(new AppError(404, "NOT_FOUND", "The requested route was not found."));
}
