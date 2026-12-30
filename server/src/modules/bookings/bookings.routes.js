import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  cancelCustomerBookingController,
  createBookingController,
  getCustomerBookingController,
  listCustomerBookingsController,
  progressManagerBookingController,
  reportCustomerBookingIssueController,
} from "./bookings.controller.js";
import {
  bookingIdParamsSchema,
  bookingIssueReportBodySchema,
  cancelBookingBodySchema,
  createBookingBodySchema,
  customerBookingsQuerySchema,
  managerEventStatusSchema,
} from "./bookings.validation.js";
import { createSslCommerzPaymentSessionController } from "../payments/sslcommerz-payments.controller.js";
import { sslCommerzPaymentSessionSchema } from "../payments/sslcommerz-payments.validation.js";

export const bookingsRouter = Router();

bookingsRouter.post(
  "/",
  requireAuth,
  requireRole("customer"),
  validateRequest({ body: createBookingBodySchema }),
  createBookingController,
);
bookingsRouter.get(
  "/my",
  requireAuth,
  requireRole("customer"),
  validateRequest({ query: customerBookingsQuerySchema }),
  listCustomerBookingsController,
);
bookingsRouter.get(
  "/:id",
  requireAuth,
  requireRole("customer"),
  validateRequest({ params: bookingIdParamsSchema }),
  getCustomerBookingController,
);
bookingsRouter.post(
  "/:id/payment-session",
  requireAuth,
  requireRole("customer"),
  validateRequest({
    params: bookingIdParamsSchema,
    body: sslCommerzPaymentSessionSchema,
  }),
  createSslCommerzPaymentSessionController,
);
bookingsRouter.post(
  "/:id/issues",
  requireAuth,
  requireRole("customer"),
  validateRequest({
    params: bookingIdParamsSchema,
    body: bookingIssueReportBodySchema,
  }),
  reportCustomerBookingIssueController,
);
bookingsRouter.patch(
  "/:id/cancel",
  requireAuth,
  requireRole("customer"),
  validateRequest({
    params: bookingIdParamsSchema,
    body: cancelBookingBodySchema,
  }),
  cancelCustomerBookingController,
);
bookingsRouter.patch(
  "/:id/status",
  requireAuth,
  requireRole("manager"),
  validateRequest({
    params: bookingIdParamsSchema,
    body: managerEventStatusSchema,
  }),
  progressManagerBookingController,
);
