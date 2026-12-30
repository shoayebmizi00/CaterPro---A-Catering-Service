import {
  apiRequest,
  authenticatedApiRequest,
  publicApiRequest,
  type ApiSuccessEnvelope,
} from "@/lib/api-client";
import type { PublicPackageDetail } from "@/features/public-catalog/types";

export interface BookingMenuItem {
  name: string;
  description: string;
  category: string;
  image: {
    url: string;
    publicId?: string;
    width?: number;
    height?: number;
  } | null;
  isVegetarian: boolean;
  isIncluded: boolean;
  sortOrder: number;
}

export interface CustomerBooking {
  id: string;
  packageId: string;
  eventType: string;
  eventDate: string;
  eventLocation: {
    venueName: string;
    addressLine: string;
    city: string;
    postalCode: string;
    country: string;
  };
  guestCount: number;
  specialInstructions: string;
  packageSnapshot: {
    name: string;
    slug: string;
    description: string;
    categoryName: string;
    images: Array<{
      url: string;
      publicId?: string;
      width?: number;
      height?: number;
      sortOrder: number;
    }>;
    additionalInformation: string;
  };
  menuSnapshot: BookingMenuItem[];
  pricePerPerson: string;
  totalAmount: string;
  currency: string;
  bookingStatus: string;
  paymentStatus: string;
  decision: {
    value: "accept" | "reject";
    reason: string | null;
    decidedAt: string | null;
  } | null;
  statusHistory: Array<{
    from: string | null;
    to: string;
    actorRole: string;
    reason: string | null;
    changedAt: string | null;
  }>;
  paymentEligibleAt: string | null;
  eventProgress: {
    confirmedAt: string | null;
    preparationAt: string | null;
    inProgressAt: string | null;
    completedAt: string | null;
    rejectedAt: string | null;
  };
  cancellation: {
    reason: string | null;
    cancelledByRole?: string;
    cancelledAt: string | null;
  } | null;
  issueReport: {
    reason: string;
    reportedByRole: string;
    reportedAt: string | null;
    status: "Open" | "Resolved" | "Dismissed";
    resolutionNote: string | null;
    resolvedAt: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ManagerBooking extends CustomerBooking {
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    image: string | null;
  } | null;
}

export interface CreateBookingInput {
  packageId: string;
  eventType: string;
  eventDate: string;
  eventLocation: CustomerBooking["eventLocation"];
  guestCount: number;
  specialInstructions: string;
}

export interface SslCommerzPaymentSession {
  paymentId: string;
  transactionId: string;
  provider: "SSLCommerz";
  amount: string;
  currency: string;
  redirectUrl: string;
  expiresAt: string | null;
}

export interface SslCommerzPaymentVerification {
  paymentStatus: string;
  verified: boolean;
}

interface CurrentUser {
  id: string;
  role: "admin" | "manager" | "customer";
  status: "active" | "inactive";
}

export function fetchCurrentBookingUser(signal?: AbortSignal) {
  return apiRequest<CurrentUser>("/auth/me", { signal });
}

export async function fetchBookablePackage(
  packageId: string,
  signal?: AbortSignal,
) {
  const response = await publicApiRequest<PublicPackageDetail>(
    `/packages/${encodeURIComponent(packageId)}`,
    { signal },
  );
  return response.data;
}

export function createCustomerBooking(input: CreateBookingInput) {
  return apiRequest<CustomerBooking>("/bookings", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchCustomerBookings(query: {
  page: number;
  status: string;
  search?: string;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<CustomerBooking[]>> {
  const search = new URLSearchParams({
    page: String(query.page),
    limit: "10",
  });
  if (query.status !== "all") search.set("bookingStatus", query.status);
  if (query.search) search.set("q", query.search);
  return authenticatedApiRequest<CustomerBooking[]>(
    `/bookings/my?${search.toString()}`,
    { signal: query.signal },
  );
}

export function fetchCustomerBooking(bookingId: string, signal?: AbortSignal) {
  return apiRequest<CustomerBooking>(
    `/bookings/${encodeURIComponent(bookingId)}`,
    { signal },
  );
}

export function createSslCommerzPaymentSession(bookingId: string) {
  return apiRequest<SslCommerzPaymentSession>(
    `/bookings/${encodeURIComponent(bookingId)}/payment-session`,
    {
      method: "POST",
      body: JSON.stringify({ provider: "sslcommerz" }),
    },
  );
}

export function verifySslCommerzPayment(tranId: string) {
  return apiRequest<SslCommerzPaymentVerification>(
    "/payments/sslcommerz/verify",
    {
      method: "POST",
      body: JSON.stringify({ tranId }),
    },
  );
}

export function fetchManagerBookings(query: {
  page: number;
  status: string;
  search?: string;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<ManagerBooking[]>> {
  const search = new URLSearchParams({
    page: String(query.page),
    limit: "10",
  });
  if (query.status !== "all") search.set("bookingStatus", query.status);
  if (query.search) search.set("q", query.search);
  return authenticatedApiRequest<ManagerBooking[]>(
    `/manager/bookings?${search.toString()}`,
    { signal: query.signal },
  );
}

export function fetchManagerBooking(bookingId: string, signal?: AbortSignal) {
  return apiRequest<ManagerBooking>(
    `/manager/bookings/${encodeURIComponent(bookingId)}`,
    { signal },
  );
}

export function fetchManagerEvents(query: {
  page: number;
  status?: string;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<ManagerBooking[]>> {
  const search = new URLSearchParams({
    page: String(query.page),
    limit: "10",
  });
  if (query.status && query.status !== "all") {
    search.set("bookingStatus", query.status);
  }
  return authenticatedApiRequest<ManagerBooking[]>(
    `/manager/events?${search.toString()}`,
    { signal: query.signal },
  );
}

export function decideManagerBooking(
  bookingId: string,
  decision: "accept" | "reject",
) {
  return apiRequest<ManagerBooking>(
    `/manager/bookings/${encodeURIComponent(bookingId)}/decision`,
    {
      method: "PATCH",
      body: JSON.stringify({ decision }),
    },
  );
}

export function updateManagerBookingStatus(
  bookingId: string,
  status: "Preparation" | "In Progress" | "Completed",
) {
  return apiRequest<ManagerBooking>(
    `/bookings/${encodeURIComponent(bookingId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}

export function cancelCustomerBooking(bookingId: string) {
  return apiRequest<CustomerBooking>(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    {
      method: "PATCH",
      body: JSON.stringify({}),
    },
  );
}

export function reportCustomerBookingIssue(bookingId: string, reason: string) {
  return apiRequest<CustomerBooking>(
    `/bookings/${encodeURIComponent(bookingId)}/issues`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    },
  );
}

export function reportManagerBookingIssue(bookingId: string, reason: string) {
  return apiRequest<ManagerBooking>(
    `/manager/bookings/${encodeURIComponent(bookingId)}/issues`,
    {
      method: "POST",
      body: JSON.stringify({ reason }),
    },
  );
}

export function formatBdt(amount: string) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) return `BDT ${amount}`;
  const whole = new Intl.NumberFormat("en-BD", {
    maximumFractionDigits: 0,
  }).format(Number(match[1]));
  const fraction = (match[2] ?? "").padEnd(2, "0");
  return `BDT ${whole}.${fraction}`;
}

export function estimateTotal(pricePerPerson: string, guestCount: number) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(pricePerPerson);
  if (!match || !Number.isSafeInteger(guestCount) || guestCount < 1) {
    return null;
  }
  const perPersonMinor =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0") || "0");
  const totalMinor = perPersonMinor * guestCount;
  if (!Number.isSafeInteger(totalMinor)) return null;
  return formatBdt(
    `${Math.floor(totalMinor / 100)}.${String(totalMinor % 100).padStart(2, "0")}`,
  );
}
