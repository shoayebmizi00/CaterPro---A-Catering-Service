import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const reviewApiMocks = vi.hoisted(() => ({
  fetchBookingReview: vi.fn(),
  fetchFeaturedReviews: vi.fn(),
  submitBookingReview: vi.fn(),
}));

const toastMocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/features/reviews/api", () => reviewApiMocks);
vi.mock("sonner", () => ({ toast: toastMocks }));

import { AccessDenied } from "@/components/auth/access-denied";
import { BookingReview } from "@/features/reviews/booking-review";
import { CustomerTestimonials } from "@/features/reviews/testimonials-section";

const BOOKING_ID = "66f000000000000000000042";

const sampleReview = {
  id: "66f000000000000000000901",
  bookingId: BOOKING_ID,
  rating: 5,
  comment: "The menu was thoughtful and the service was calm and precise.",
  customerDisplayName: "Amina R.",
  packageName: "Royal Wedding Feast",
  eventType: "Wedding reception",
  createdAt: "2026-12-19T10:00:00.000Z",
};

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

describe("customer testimonials and booking reviews", () => {
  beforeEach(() => {
    reviewApiMocks.fetchBookingReview.mockReset();
    reviewApiMocks.fetchFeaturedReviews.mockReset();
    reviewApiMocks.submitBookingReview.mockReset();
    toastMocks.success.mockReset();
    toastMocks.error.mockReset();
  });

  it("renders featured testimonials returned by the reviews API", async () => {
    reviewApiMocks.fetchFeaturedReviews.mockResolvedValue([sampleReview]);

    renderWithQuery(<CustomerTestimonials />);

    expect(
      await screen.findByText(
        /The menu was thoughtful and the service was calm and precise\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Amina R.")).toBeInTheDocument();
    expect(screen.getByText(/Royal Wedding Feast/)).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Rated 5 out of 5" }),
    ).toBeInTheDocument();
  });

  it("stays hidden when there are no featured testimonials", async () => {
    reviewApiMocks.fetchFeaturedReviews.mockResolvedValue([]);
    const { container } = renderWithQuery(<CustomerTestimonials />);

    await waitFor(() =>
      expect(reviewApiMocks.fetchFeaturedReviews).toHaveBeenCalled(),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows an existing review for a completed booking", async () => {
    reviewApiMocks.fetchBookingReview.mockResolvedValue({
      success: true,
      message: "Booking review retrieved.",
      data: sampleReview,
      meta: {},
    });

    renderWithQuery(<BookingReview bookingId={BOOKING_ID} />);

    expect(await screen.findByText(`“${sampleReview.comment}”`)).toBeVisible();
    expect(screen.getByText(/Published as Amina R\./)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Publish review" }),
    ).not.toBeInTheDocument();
  });

  it("validates and submits a review for a completed booking", async () => {
    const user = userEvent.setup();
    reviewApiMocks.fetchBookingReview.mockResolvedValue({
      success: true,
      message: "Booking review retrieved.",
      data: null,
      meta: {},
    });
    reviewApiMocks.submitBookingReview.mockResolvedValue({
      success: true,
      message: "Thank you for sharing your review.",
      data: sampleReview,
      meta: {},
    });

    renderWithQuery(<BookingReview bookingId={BOOKING_ID} />);

    const publish = await screen.findByRole("button", {
      name: "Publish review",
    });
    await user.click(publish);
    expect(await screen.findByText("Choose a star rating.")).toBeVisible();
    expect(
      await screen.findByText(/Share at least 10 characters/),
    ).toBeVisible();
    expect(reviewApiMocks.submitBookingReview).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "5 stars" }));
    await user.type(
      screen.getByLabelText("Your review"),
      "  A warm and beautifully paced dinner.  ",
    );
    await user.click(publish);

    await waitFor(() =>
      expect(reviewApiMocks.submitBookingReview).toHaveBeenCalled(),
    );
    expect(reviewApiMocks.submitBookingReview.mock.calls[0]?.[0]).toEqual({
      bookingId: BOOKING_ID,
      rating: 5,
      comment: "A warm and beautifully paced dinner.",
    });
    expect(await screen.findByText(/Published as Amina R\./)).toBeVisible();
    expect(toastMocks.success).toHaveBeenCalledWith(
      "Your review has been shared.",
    );
  });

  it("renders role-specific access guidance on the access denied view", () => {
    render(<AccessDenied role="manager" />);
    expect(
      screen.getByRole("heading", { name: "Manager access required" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Go to my dashboard" }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      screen.getByRole("link", { name: "Sign in with another account" }),
    ).toHaveAttribute("href", "/login");
  });
});
