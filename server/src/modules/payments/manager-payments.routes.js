import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import { listManagerPaymentsController } from "./manager-payments.controller.js";
import { managerPaymentsQuerySchema } from "./manager-payments.validation.js";

export const managerPaymentsRouter = Router();

managerPaymentsRouter.get(
  "/",
  requireAuth,
  requireRole("manager"),
  validateRequest({ query: managerPaymentsQuerySchema }),
  listManagerPaymentsController,
);
