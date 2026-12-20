import { sendSuccess } from "../../utils/api-response.js";
import {
  createBookingReview,
  getCustomerBookingReview,
  getFeaturedReviews,
} from "./reviews.service.js";

export async function listFeaturedReviewsController(request, response) {
  const reviews = await getFeaturedReviews(request.validated.query.limit);
  sendSuccess(response, 200, "Featured reviews retrieved.", reviews);
}

export async function getBookingReviewController(request, response) {
  const review = await getCustomerBookingReview(
    request.authenticatedUser.id,
    request.validated.params.bookingId,
  );
  sendSuccess(response, 200, "Booking review retrieved.", review);
}

export async function createReviewController(request, response) {
  const review = await createBookingReview(
    request.authenticatedUser.id,
    request.authenticatedUser.name,
    request.validated.body,
  );
  sendSuccess(response, 201, "Thank you for sharing your review.", review);
}
