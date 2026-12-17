import { Router } from "express";
import { getHealthStatus } from "../services/health.service.js";
import { successResponse } from "../utils/api-response.js";

export const healthRouter = Router();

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
