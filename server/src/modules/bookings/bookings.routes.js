import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  cancelCustomerBookingController,
  createBookingController,
  getCustomerBookingController,
  listCustomerBookingsController,
} from "./bookings.controller.js";
import {
  bookingIdParamsSchema,
  cancelBookingBodySchema,
  createBookingBodySchema,
  customerBookingsQuerySchema,
} from "./bookings.validation.js";

export const bookingsRouter = Router();

bookingsRouter.use(requireAuth, requireRole("customer"));
bookingsRouter.post(
  "/",
  validateRequest({ body: createBookingBodySchema }),
  createBookingController,
);
bookingsRouter.get(
  "/my",
  validateRequest({ query: customerBookingsQuerySchema }),
  listCustomerBookingsController,
);
bookingsRouter.get(
  "/:id",
  validateRequest({ params: bookingIdParamsSchema }),
  getCustomerBookingController,
);
bookingsRouter.patch(
  "/:id/cancel",
  validateRequest({
    params: bookingIdParamsSchema,
    body: cancelBookingBodySchema,
  }),
  cancelCustomerBookingController,
);
