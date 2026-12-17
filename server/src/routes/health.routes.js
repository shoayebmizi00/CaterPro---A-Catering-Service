import { Router } from "express";
import { getDatabaseStatus } from "../config/database.js";
import { successResponse } from "../utils/api-response.js";

export const healthRouter = Router();

healthRouter.get("/", async (request, response, next) => {
  try {
    const databaseStatus = await getDatabaseStatus();
    response.status(200).json(
      successResponse("Health status retrieved.", {
        application: { status: "ok" },
        database: { status: databaseStatus },
      }),
    );
  } catch (error) {
    next(error);
  }
});
