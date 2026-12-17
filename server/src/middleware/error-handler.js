import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { errorResponse } from "../utils/api-response.js";
import { HttpError } from "./http-error.js";

export function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    const errors = error.issues.map((issue) => ({
      code: "VALIDATION_ERROR",
      field: issue.path.length > 0 ? issue.path.join(".") : undefined,
      message: issue.message,
    }));

    response
      .status(400)
      .json(errorResponse("The request contains invalid fields.", errors));
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.statusCode).json(
      errorResponse(error.message, [
        {
          code: error.code,
          ...(error.field ? { field: error.field } : {}),
          message: error.message,
        },
      ]),
    );
    return;
  }

  if (error?.type === "entity.too.large") {
    response.status(413).json(
      errorResponse("The request body exceeds the allowed size.", [
        {
          code: "PAYLOAD_TOO_LARGE",
          message: "The request body exceeds the allowed size.",
        },
      ]),
    );
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json(
      errorResponse("The request body is not valid JSON.", [
        {
          code: "MALFORMED_JSON",
          message: "The request body is not valid JSON.",
        },
      ]),
    );
    return;
  }

  logger.error(
    {
      requestId: request.id,
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorCode: error?.code,
    },
    "Unhandled request error",
  );
  response.status(500).json(
    errorResponse("An unexpected server error occurred.", [
      {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    ]),
  );
}
