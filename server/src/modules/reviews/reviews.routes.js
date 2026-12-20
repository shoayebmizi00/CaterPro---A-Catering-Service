import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  createReviewController,
  getBookingReviewController,
  listFeaturedReviewsController,
} from "./reviews.controller.js";
import {
  createReviewBodySchema,
  featuredReviewsQuerySchema,
  reviewBookingParamsSchema,
} from "./reviews.validation.js";

export const reviewsRouter = Router();

reviewsRouter.get(
  "/featured",
  validateRequest({ query: featuredReviewsQuerySchema }),
  listFeaturedReviewsController,
);

reviewsRouter.get(
  "/booking/:bookingId",
  requireAuth,
  requireRole("customer"),
  validateRequest({ params: reviewBookingParamsSchema }),
  getBookingReviewController,
);

reviewsRouter.post(
  "/",
  requireAuth,
  requireRole("customer"),
  validateRequest({ body: createReviewBodySchema }),
  createReviewController,
);
