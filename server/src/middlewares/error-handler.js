import {
  MongoNetworkError,
  MongoNotConnectedError,
  MongoServerSelectionError,
} from "mongodb";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/app-error.js";
import { sendError } from "../utils/api-response.js";

const MONGO_CONNECTIVITY_ERRORS = [
  MongoNetworkError,
  MongoNotConnectedError,
  MongoServerSelectionError,
];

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
    sendError(response, 400, "The request contains invalid fields.", errors);
    return;
  }

  if (error instanceof AppError) {
    sendError(
      response,
      error.statusCode,
      error.message,
      error.errors.length > 0
        ? error.errors
        : [{ code: error.code, message: error.message }],
    );
    return;
  }

  if (error?.code === 11000) {
    sendError(response, 409, "A resource with these values already exists.", [
      {
        code: "DUPLICATE_RESOURCE",
        message: "A resource with these values already exists.",
      },
    ]);
    return;
  }

  if (
    MONGO_CONNECTIVITY_ERRORS.some((ErrorType) => error instanceof ErrorType) ||
    ["MongoNetworkTimeoutError", "MongoTopologyClosedError"].includes(
      error?.name,
    )
  ) {
    logger.error(
      {
        requestId: request.id,
        errorName: error.name,
        errorCode: error.code,
      },
      "MongoDB operation failed because the database is unavailable",
    );
    sendError(response, 503, "The database is temporarily unavailable.", [
      {
        code: "DATABASE_UNAVAILABLE",
        message: "The database is temporarily unavailable.",
      },
    ]);
    return;
  }

  if (error?.type === "entity.too.large") {
    sendError(response, 413, "The request body exceeds the allowed size.", [
      {
        code: "PAYLOAD_TOO_LARGE",
        message: "The request body exceeds the allowed size.",
      },
    ]);
    return;
  }

  if (error instanceof SyntaxError && "body" in error) {
    sendError(response, 400, "The request body is not valid JSON.", [
      {
        code: "MALFORMED_JSON",
        message: "The request body is not valid JSON.",
      },
    ]);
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
  sendError(response, 500, "An unexpected server error occurred.", [
    {
      code: "INTERNAL_ERROR",
      message: "An unexpected server error occurred.",
    },
  ]);
}
