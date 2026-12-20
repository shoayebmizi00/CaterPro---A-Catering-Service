import { Router } from "express";
import { getHealthStatus } from "../services/health.service.js";
import {
  sendError,
  sendSuccess,
  successResponse,
} from "../utils/api-response.js";

export const healthRouter = Router();

healthRouter.get("/live", (_request, response) => {
  sendSuccess(response, 200, "Application is live.", {
    application: { status: "ok" },
  });
});

healthRouter.get("/ready", async (_request, response, next) => {
  try {
    const status = await getHealthStatus();
    if (status.database.status !== "connected") {
      sendError(response, 503, "The service is not ready.", [
        { code: "NOT_READY", message: "The database is unavailable." },
      ]);
      return;
    }
    sendSuccess(response, 200, "Service is ready.", status);
  } catch (error) {
    next(error);
  }
});

healthRouter.get("/", async (request, response, next) => {
  try {
    response
      .status(200)
      .json(
        successResponse("Health status retrieved.", await getHealthStatus()),
      );
  } catch (error) {
    next(error);
  }
});
