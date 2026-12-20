import { apiRequest, authenticatedApiRequest } from "@/lib/api-client";

export interface Review {
  id: string;
  bookingId: string;
  rating: number;
  comment: string;
  customerDisplayName: string;
  packageName: string;
  eventType: string;
  createdAt: string | null;
}

export function fetchFeaturedReviews(signal?: AbortSignal) {
  return apiRequest<Review[]>("/reviews/featured?limit=6", { signal });
}

export function fetchBookingReview(bookingId: string, signal?: AbortSignal) {
  return authenticatedApiRequest<Review | null>(
    `/reviews/booking/${encodeURIComponent(bookingId)}`,
    { signal },
  );
}

export function submitBookingReview(input: {
  bookingId: string;
  rating: number;
  comment: string;
}) {
  return authenticatedApiRequest<Review>("/reviews", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
