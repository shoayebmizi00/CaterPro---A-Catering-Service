import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  createCustomerBooking: vi.fn(),
  fetchBookablePackage: vi.fn(),
  fetchCurrentBookingUser: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: mocks.useSession,
  },
}));

vi.mock("@/features/bookings/api", () => ({
  createCustomerBooking: mocks.createCustomerBooking,
  fetchBookablePackage: mocks.fetchBookablePackage,
  fetchCurrentBookingUser: mocks.fetchCurrentBookingUser,
  formatBdt: (value: string) => `BDT ${value}`,
  estimateTotal: (price: string, guests: number) =>
    `BDT ${(Number(price) * guests).toFixed(2)}`,
}));

import { BookingForm } from "@/features/bookings/booking-form";

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const VALID_PACKAGE_ID = "66f000000000000000000001";

const samplePackage = {
  id: VALID_PACKAGE_ID,
  name: "Garden Wedding Feast",
  slug: "garden-wedding-feast",
  pricePerPerson: "1500.00",
  currency: "BDT",
  minGuestCount: 20,
  maxGuestCount: 100,
  category: { id: "cat-1", name: "Wedding", slug: "wedding" },
};

describe("BookingForm", () => {
  beforeEach(() => {
    mocks.useSession.mockReturnValue({
      data: { user: { id: "cust-1", name: "Aisha" } },
      isPending: false,
    });
    mocks.fetchCurrentBookingUser.mockResolvedValue({
      id: "cust-1",
      role: "customer",
      status: "active",
    });
    mocks.fetchBookablePackage.mockResolvedValue(samplePackage);
    mocks.createCustomerBooking.mockReset();
  });

  it("shows an error state for an invalid package link ID", () => {
    renderWithQuery(<BookingForm packageId="invalid-id" />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("blocks non-customer roles from submitting bookings", async () => {
    mocks.fetchCurrentBookingUser.mockResolvedValue({
      id: "mgr-1",
      role: "manager",
      status: "active",
    });

    renderWithQuery(<BookingForm packageId={VALID_PACKAGE_ID} />);

    expect(
      await screen.findByText("Customer access required"),
    ).toBeInTheDocument();
  });

  it("validates guest count bounds and submits a valid booking request", async () => {
    const user = userEvent.setup();
    mocks.createCustomerBooking.mockResolvedValue({
      id: "66f000000000000000000099",
      packageSnapshot: { name: "Garden Wedding Feast" },
      totalAmount: "45000.00",
      bookingStatus: "Pending",
    });

    renderWithQuery(<BookingForm packageId={VALID_PACKAGE_ID} />);
    await screen.findByRole("heading", { name: "Tell us about your event." });

    const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const localInputValue = new Date(
      futureDate.getTime() - futureDate.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 16);

    await user.type(screen.getByLabelText("Event type"), "Wedding reception");
    await user.type(screen.getByLabelText(/event date/i), localInputValue);
    await user.type(screen.getByLabelText("Venue name"), "Lotus Hall");
    await user.type(screen.getByLabelText(/address/i), "12 Gulshan Road");
    await user.type(screen.getByLabelText("City"), "Dhaka");
    await user.type(screen.getByLabelText("Postal code"), "1212");

    // Attempt below minimum guest count
    const guestsInput = screen.getByLabelText(/guest count/i);
    await user.clear(guestsInput);
    await user.type(guestsInput, "10");
    await user.click(
      screen.getByRole("button", { name: "Submit booking request" }),
    );
    expect(
      await screen.findByText(/requires at least 20 guests/i),
    ).toBeInTheDocument();
    expect(mocks.createCustomerBooking).not.toHaveBeenCalled();

    // Valid guest count submits
    await user.clear(guestsInput);
    await user.type(guestsInput, "30");
    await user.click(
      screen.getByRole("button", { name: "Submit booking request" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Your booking request is in." }),
      ).toBeInTheDocument(),
    );
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("BDT 45000.00")).toBeInTheDocument();
  });

  it("prompts anonymous visitors to sign in before booking", () => {
    mocks.useSession.mockReturnValue({ data: null, isPending: false });
    renderWithQuery(<BookingForm packageId={VALID_PACKAGE_ID} />);
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });
});
