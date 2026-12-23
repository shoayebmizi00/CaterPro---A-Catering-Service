import { app } from "../src/app.js";
import { initializeAuth } from "../src/auth/auth-handler.js";
import { logger } from "../src/config/logger.js";
import {
  closeDatabase,
  connectDatabase,
  getDatabase,
} from "../src/database/connection.js";
import { initializeIndexes } from "../src/database/indexes.js";
import { sendError } from "../src/utils/api-response.js";

let initializationPromise;

async function initialize() {
  await connectDatabase();
  try {
    await initializeIndexes(getDatabase());
    initializeAuth();
  } catch (error) {
    await closeDatabase().catch((closeError) => {
      logger.warn(
        {
          errorName:
            closeError instanceof Error ? closeError.name : "UnknownError",
        },
        "Serverless API database cleanup failed.",
      );
    });
    throw error;
  }
}

function ensureInitialized() {
  if (!initializationPromise) {
    initializationPromise = initialize().catch((error) => {
      initializationPromise = undefined;
      throw error;
    });
  }
  return initializationPromise;
}

export default async function handler(request, response) {
  try {
    await ensureInitialized();
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorCode: error?.code,
      },
      "Serverless API initialization failed.",
    );
    sendError(response, 503, "The service is temporarily unavailable.", [
      {
        code: "SERVICE_UNAVAILABLE",
        message: "The service is temporarily unavailable.",
      },
    ]);
    return;
  }

  return app(request, response);
}
