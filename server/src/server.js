import { app } from "./app.js";
import { closeDatabase, connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

async function startServer() {
  try {
    await connectDatabase();
    logger.info("MongoDB connection established.");
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorCode: error?.code,
      },
      "MongoDB connection failed; API is starting in degraded mode.",
    );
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
}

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
