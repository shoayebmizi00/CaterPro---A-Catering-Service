import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import { listCustomerPaymentsController } from "./payments.controller.js";
import { customerPaymentsQuerySchema } from "./payments.validation.js";

export const customerPaymentsRouter = Router();

customerPaymentsRouter.get(
  "/",
  requireAuth,
  requireRole("customer"),
  validateRequest({ query: customerPaymentsQuerySchema }),
  listCustomerPaymentsController,
);
