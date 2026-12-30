import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  decideManagerBookingController,
  getManagerBookingController,
  listManagerBookingsController,
  reportManagerBookingIssueController,
} from "./manager-bookings.controller.js";
import {
  bookingIdParamsSchema,
  bookingIssueReportBodySchema,
  managerBookingDecisionSchema,
  managerBookingsQuerySchema,
} from "./bookings.validation.js";

export const managerBookingsRouter = Router();

managerBookingsRouter.use(requireAuth, requireRole("manager"));
managerBookingsRouter.get(
  "/",
  validateRequest({ query: managerBookingsQuerySchema }),
  listManagerBookingsController,
);
managerBookingsRouter.get(
  "/:id",
  validateRequest({ params: bookingIdParamsSchema }),
  getManagerBookingController,
);
managerBookingsRouter.post(
  "/:id/issues",
  validateRequest({
    params: bookingIdParamsSchema,
    body: bookingIssueReportBodySchema,
  }),
  reportManagerBookingIssueController,
);
managerBookingsRouter.patch(
  "/:id/decision",
  validateRequest({
    params: bookingIdParamsSchema,
    body: managerBookingDecisionSchema,
  }),
  decideManagerBookingController,
);
