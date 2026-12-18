import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  getAdminPaymentController,
  listAdminPaymentsController,
  recordPaymentInvestigationController,
} from "./admin-payments.controller.js";
import {
  adminPaymentParamsSchema,
  adminPaymentsQuerySchema,
  paymentInvestigationBodySchema,
} from "./admin-payments.validation.js";

export const adminPaymentsRouter = Router();

adminPaymentsRouter.use(requireAuth, requireRole("admin"));
adminPaymentsRouter.get(
  "/",
  validateRequest({ query: adminPaymentsQuerySchema }),
  listAdminPaymentsController,
);
adminPaymentsRouter.get(
  "/:paymentId",
  validateRequest({ params: adminPaymentParamsSchema }),
  getAdminPaymentController,
);
adminPaymentsRouter.post(
  "/:paymentId/investigations",
  validateRequest({
    params: adminPaymentParamsSchema,
    body: paymentInvestigationBodySchema,
  }),
  recordPaymentInvestigationController,
);
