import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  getAdminBookingController,
  listAdminBookingsController,
  recordBookingInvestigationController,
} from "./admin-bookings.controller.js";
import {
  adminBookingParamsSchema,
  adminBookingsQuerySchema,
  bookingInvestigationBodySchema,
} from "./admin-bookings.validation.js";

export const adminBookingsRouter = Router();

adminBookingsRouter.use(requireAuth, requireRole("admin"));
adminBookingsRouter.get(
  "/",
  validateRequest({ query: adminBookingsQuerySchema }),
  listAdminBookingsController,
);
adminBookingsRouter.get(
  "/:id",
  validateRequest({ params: adminBookingParamsSchema }),
  getAdminBookingController,
);
adminBookingsRouter.post(
  "/:id/investigations",
  validateRequest({
    params: adminBookingParamsSchema,
    body: bookingInvestigationBodySchema,
  }),
  recordBookingInvestigationController,
);
