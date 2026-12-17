import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { getCustomerAnalyticsController } from "./analytics.controller.js";

export const customerAnalyticsRouter = Router();

customerAnalyticsRouter.get(
  "/customer",
  requireAuth,
  requireRole("customer"),
  getCustomerAnalyticsController,
);
