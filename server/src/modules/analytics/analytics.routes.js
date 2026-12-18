import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import {
  getCustomerAnalyticsController,
  getAdminAnalyticsController,
  getManagerAnalyticsController,
} from "./analytics.controller.js";

export const analyticsRouter = Router();

analyticsRouter.get(
  "/customer",
  requireAuth,
  requireRole("customer"),
  getCustomerAnalyticsController,
);
analyticsRouter.get(
  "/manager",
  requireAuth,
  requireRole("manager"),
  getManagerAnalyticsController,
);
analyticsRouter.get(
  "/admin",
  requireAuth,
  requireRole("admin"),
  getAdminAnalyticsController,
);
