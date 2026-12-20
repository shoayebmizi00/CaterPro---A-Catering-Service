import { AppError } from "../../utils/app-error.js";
import {
  findCustomerBookingForReview,
  findReviewByBooking,
  insertReview,
  listFeaturedReviews,
  serializeReview,
} from "./reviews.repository.js";

function publicDisplayName(name) {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CaterPro customer";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export async function getFeaturedReviews(limit) {
  const reviews = await listFeaturedReviews(limit);
  return reviews.map(serializeReview);
}

export async function getCustomerBookingReview(customerId, bookingId) {
  const booking = await findCustomerBookingForReview(customerId, bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  const review = await findReviewByBooking(bookingId);
  return review ? serializeReview(review) : null;
}

export async function createBookingReview(customerId, customerName, input) {
  const booking = await findCustomerBookingForReview(
    customerId,
    input.bookingId,
  );
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  if (booking.bookingStatus !== "Completed") {
    throw new AppError(
      422,
      "REVIEW_NOT_ELIGIBLE",
      "Only Completed bookings can be reviewed.",
    );
  }
  if (await findReviewByBooking(input.bookingId)) {
    throw new AppError(
      409,
      "REVIEW_ALREADY_SUBMITTED",
      "You have already reviewed this completed booking.",
    );
  }

  const now = new Date();
  const created = await insertReview({
    bookingId: booking._id,
    customerId,
    managerId: String(booking.managerId),
    packageId: String(booking.packageId),
    packageName: booking.packageSnapshot?.name ?? "Catering service",
    eventType: booking.eventType ?? "",
    rating: input.rating,
    comment: input.comment,
    customerDisplayName: publicDisplayName(customerName),
    createdAt: now,
    updatedAt: now,
  });

  return serializeReview(created);
}
