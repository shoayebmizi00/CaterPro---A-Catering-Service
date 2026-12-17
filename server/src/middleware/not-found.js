import { HttpError } from "./http-error.js";

export function notFoundHandler(request, response, next) {
  next(
    new HttpError(
      404,
      "NOT_FOUND",
      `No route matches ${request.method} ${request.path}.`,
    ),
  );
}
