import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const bookingApiMocks = vi.hoisted(() => ({
  cancelCustomerBooking: vi.fn(),
  createSslCommerzPaymentSession: vi.fn(),
  fetchCustomerBooking: vi.fn(),
  fetchCustomerBookings: vi.fn(),
  formatBdt: (value: string) => `BDT ${value}`,
  verifySslCommerzPayment: vi.fn(),
}));

const customerApiMocks = vi.hoisted(() => ({
  fetchCustomerPayments: vi.fn(),
}));

const notifApiMocks = vi.hoisted(() => ({
  NOTIFICATIONS_QUERY_KEY: ["notifications"],
  fetchNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  deleteNotification: vi.fn(),
}));

vi.mock("@/features/bookings/api", () => bookingApiMocks);
vi.mock("@/features/customer-dashboard/api", () => customerApiMocks);
vi.mock("@/features/notifications/api", () => notifApiMocks);
vi.mock("@/features/reviews/api", () => ({
  fetchBookingReview: vi.fn().mockResolvedValue({
    success: true,
    message: "Booking review retrieved.",
    data: null,
    meta: {},
  }),
  fetchFeaturedReviews: vi.fn().mockResolvedValue([]),
  submitBookingReview: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { CustomerBookingDetail } from "@/features/bookings/customer-booking-detail";
import { CustomerBookingList } from "@/features/bookings/customer-booking-list";
import { CustomerPaymentHistory } from "@/features/customer-dashboard/customer-payment-history";
import { NotificationCenter } from "@/features/notifications/notification-center";

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const BOOKING_ID = "66f000000000000000000042";

function makeBooking(overrides: Record<string, unknown> = {}) {
  return {
    id: BOOKING_ID,
    packageId: "66f000000000000000000001",
    eventType: "Wedding",
    eventDate: "2027-02-15T12:00:00.000Z",
    eventLocation: {
      venueName: "Grand Hall",
      addressLine: "10 Road",
      city: "Dhaka",
      postalCode: "1212",
      country: "Bangladesh",
    },
    guestCount: 50,
    specialInstructions: "",
    packageSnapshot: {
      name: "Royal Feast",
      slug: "royal-feast",
      description: "Full-service wedding catering.",
      categoryName: "Wedding",
      images: [],
      additionalInformation: "",
    },
    menuSnapshot: [
      {
        name: "Biryani",
        description: "Spiced rice.",
        category: "Main",
        image: null,
        isVegetarian: false,
        isIncluded: true,
        sortOrder: 0,
      },
    ],
    pricePerPerson: "1200.00",
    totalAmount: "60000.00",
    currency: "BDT",
    bookingStatus: "Completed",
    paymentStatus: "Unpaid",
    decision: {
      value: "accept",
      reason: null,
      decidedAt: "2027-01-01T00:00:00.000Z",
    },
    statusHistory: [],
    paymentEligibleAt: "2027-02-15T18:00:00.000Z",
    eventProgress: {
      confirmedAt: "2027-01-01T00:00:00.000Z",
      preparationAt: "2027-02-14T08:00:00.000Z",
      inProgressAt: "2027-02-15T10:00:00.000Z",
      completedAt: "2027-02-15T18:00:00.000Z",
      rejectedAt: null,
    },
    cancellation: null,
    createdAt: "2026-12-20T00:00:00.000Z",
    updatedAt: "2027-02-15T18:00:00.000Z",
    ...overrides,
  };
}

describe("Dashboard tables, status badges, payment UI, notifications, error & empty states", () => {
  beforeEach(() => {
    for (const group of [bookingApiMocks, customerApiMocks, notifApiMocks]) {
      for (const fn of Object.values(group)) {
        if (typeof fn === "function" && "mockReset" in fn) fn.mockReset();
      }
    }
  });

  it("renders status Badge variants and ErrorState / EmptyState primitives", () => {
    render(
      <div>
        <Badge variant="default">Completed</Badge>
        <Badge variant="destructive">Rejected</Badge>
        <ErrorState description="Something went wrong." />
        <EmptyState title="Nothing here" description="No rows yet." />
      </div>,
    );

    expect(screen.getByText("Completed")).toHaveAttribute(
      "data-variant",
      "default",
    );
    expect(screen.getByText("Rejected")).toHaveAttribute(
      "data-variant",
      "destructive",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Something went wrong.",
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });

  it("enables SSLCommerz checkout for a Completed/Unpaid booking", async () => {
    bookingApiMocks.fetchCustomerBooking.mockResolvedValue(makeBooking());

    renderWithQuery(<CustomerBookingDetail bookingId={BOOKING_ID} />);

    expect(await screen.findByText("Royal Feast")).toBeInTheDocument();
    const payButton = screen.getByRole("button", { name: "Pay Now" });
    expect(payButton).toBeEnabled();
    expect(
      screen.getByText(/marked Paid only after SSLCommerz confirms payment/i),
    ).toBeInTheDocument();
  });

  it("shows payment history rows, status badges, empty state, and error state", async () => {
    customerApiMocks.fetchCustomerPayments.mockResolvedValueOnce({
      data: [
        {
          id: "pay-1",
          transactionId: "TXN-2026-001",
          bookingId: BOOKING_ID,
          bookingReference: "Royal Feast · 00000042",
          eventDate: "2027-02-15T12:00:00.000Z",
          amount: "60000.00",
          currency: "BDT",
          provider: "SSLCommerz",
          paymentStatus: "Paid",
          createdAt: "2027-02-16T10:00:00.000Z",
          verifiedAt: "2027-02-16T10:01:00.000Z",
        },
      ],
      meta: { page: 1, total: 1, totalPages: 1 },
    });

    const { unmount } = renderWithQuery(<CustomerPaymentHistory />);
    expect((await screen.findAllByText("TXN-2026-001")).length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByText("Paid").length).toBeGreaterThan(0);
    unmount();

    customerApiMocks.fetchCustomerPayments.mockResolvedValueOnce({
      data: [],
      meta: { page: 1, total: 0, totalPages: 1 },
    });
    const emptyRender = renderWithQuery(<CustomerPaymentHistory />);
    expect(
      await screen.findByText("No payment records yet"),
    ).toBeInTheDocument();
    emptyRender.unmount();

    customerApiMocks.fetchCustomerPayments.mockRejectedValueOnce(
      new Error("Payments API down"),
    );
    renderWithQuery(<CustomerPaymentHistory />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Payments API down",
    );
  });

  it("renders customer bookings table and empty state", async () => {
    bookingApiMocks.fetchCustomerBookings.mockResolvedValueOnce({
      data: [makeBooking({ bookingStatus: "Confirmed" })],
      meta: { page: 1, total: 1, totalPages: 1 },
    });

    const { unmount } = renderWithQuery(<CustomerBookingList />);
    expect((await screen.findAllByText("Royal Feast")).length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByText("Confirmed").length).toBeGreaterThan(0);
    unmount();

    bookingApiMocks.fetchCustomerBookings.mockResolvedValueOnce({
      data: [],
      meta: { page: 1, total: 0, totalPages: 1 },
    });
    renderWithQuery(<CustomerBookingList />);
    expect(await screen.findByText(/no booking/i)).toBeInTheDocument();
  });

  it("renders notifications, empty state, and supports marking all as read", async () => {
    const user = userEvent.setup();
    notifApiMocks.fetchNotifications.mockResolvedValue({
      data: [
        {
          id: "notif-1",
          type: "BOOKING_ACCEPTED",
          title: "Booking accepted",
          message: "Your Royal Feast booking was accepted.",
          isRead: false,
          createdAt: "2026-12-19T12:00:00.000Z",
          relatedResource: { type: "booking", id: BOOKING_ID },
        },
      ],
      meta: { page: 1, total: 1, totalPages: 1, unreadCount: 1 },
    });
    notifApiMocks.markAllNotificationsRead.mockResolvedValue({
      modifiedCount: 1,
    });

    renderWithQuery(<NotificationCenter audience="customer" />);

    expect(
      await screen.findByRole("heading", { name: "Booking accepted" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /mark all/i }));
    await waitFor(() =>
      expect(notifApiMocks.markAllNotificationsRead).toHaveBeenCalledOnce(),
    );
  });
});
