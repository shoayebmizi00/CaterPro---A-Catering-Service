import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";
import { AppError } from "../../utils/app-error.js";
import { toObjectId } from "../../utils/object-id.js";

registerCollectionIndexes("reviews", [
  {
    key: { bookingId: 1 },
    name: "uniq_review_per_booking",
    unique: true,
  },
  {
    key: { rating: 1, createdAt: -1, _id: -1 },
    name: "featured_reviews",
  },
  {
    key: { customerId: 1, createdAt: -1 },
    name: "customer_reviews",
  },
]);

function serializeDate(value) {
  return value instanceof Date ? value.toISOString() : null;
}

export function serializeReview(review) {
  return {
    id: String(review._id),
    bookingId: String(review.bookingId),
    rating: review.rating,
    comment: review.comment,
    customerDisplayName: review.customerDisplayName,
    packageName: review.packageName,
    eventType: review.eventType ?? "",
    createdAt: serializeDate(review.createdAt),
  };
}

export async function findReviewByBooking(bookingId) {
  return getCollection("reviews").findOne({
    bookingId: toObjectId(bookingId, "bookingId"),
  });
}

export async function listFeaturedReviews(limit) {
  return getCollection("reviews")
    .find({ rating: { $gte: 4 } })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .toArray();
}

export async function findCustomerBookingForReview(customerId, bookingId) {
  return getCollection("bookings").findOne({
    _id: toObjectId(bookingId, "bookingId"),
    customerId,
  });
}

export async function insertReview(review) {
  try {
    const result = await getCollection("reviews").insertOne(review);
    return { ...review, _id: result.insertedId };
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        409,
        "REVIEW_ALREADY_SUBMITTED",
        "You have already reviewed this completed booking.",
      );
    }
    throw error;
  }
}
