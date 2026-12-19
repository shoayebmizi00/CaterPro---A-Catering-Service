import { app } from "./app.js";
import { initializeAuth } from "./auth/auth-handler.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  closeDatabase,
  connectDatabase,
  getDatabase,
} from "./database/connection.js";
import { initializeIndexes } from "./database/indexes.js";
import { seedDevelopmentCategories } from "./modules/categories/categories.repository.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

export async function startServer() {
  try {
    await connectDatabase();
    await initializeIndexes(getDatabase());
    if (env.NODE_ENV === "development") {
      await seedDevelopmentCategories();
    }
    initializeAuth();
    logger.info("MongoDB connection established.");
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorCode: error?.code,
      },
      "Infrastructure initialization failed; API is starting in degraded mode.",
    );
    try {
      await closeDatabase();
    } catch (closeError) {
      logger.error(
        {
          errorName:
            closeError instanceof Error ? closeError.name : "UnknownError",
        },
        "MongoDB cleanup after startup failure failed.",
      );
    }
    if (env.NODE_ENV === "production") {
      throw error;
    }
  }

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "CaterPro API listening.");
  });

  const shutdown = (signal) => {
    logger.info({ signal }, "Shutting down CaterPro API.");
    server.close(async (error) => {
      if (error) {
        logger.error(
          { errorName: error.name, errorCode: error.code },
          "HTTP server shutdown failed.",
        );
        process.exitCode = 1;
      }

      try {
        await closeDatabase();
      } catch (closeError) {
        logger.error(
          {
            errorName:
              closeError instanceof Error ? closeError.name : "UnknownError",
          },
          "MongoDB shutdown failed.",
        );
        process.exitCode = 1;
      }
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  return server;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  startServer().catch((error) => {
    logger.fatal(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorCode: error?.code,
      },
      "CaterPro API failed to start.",
    );
    process.exitCode = 1;
  });
}
