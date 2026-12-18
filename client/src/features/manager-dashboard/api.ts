import {
  apiRequest,
  authenticatedApiRequest,
  type ApiSuccessEnvelope,
} from "@/lib/api-client";
import type { CustomerProfile } from "@/features/customer-dashboard/api";

export interface ManagerOverview {
  totalPackages: number;
  totalBookingRequests: number;
  confirmedBookings: number;
  completedEvents: number;
  completedEventsAwaitingPayment: number;
  /** Contracted value of Completed bookings — money received is totalRevenueReceived. */
  completedBookingAmount: string;
  /** Net received = grossCollected - refundedTransactions.amount. */
  totalRevenueReceived: string;
  netRevenueReceived: string;
  grossCollected: string;
  successfulTransactions: { count: number; amount: string };
  refundedTransactions: { count: number; amount: string };
  pendingPayments: { count: number; amount: string };
  failedTransactions: { count: number; amount: string };
  monthlyRevenue: Array<{ month: string; amount: string }>;
  bookingTrends: Array<{ month: string; count: number }>;
  bookingStatusDistribution: Array<{ status: string; count: number }>;
  popularPackages: Array<{ name: string; bookings: number }>;
}

export interface ManagerPayment {
  id: string;
  transactionId: string;
  bookingId: string;
  bookingReference: string;
  customerName: string;
  amount: string;
  currency: string;
  provider: string;
  paymentMethod: string | null;
  paymentStatus:
    | "Initiated"
    | "PendingVerification"
    | "Paid"
    | "Failed"
    | "Cancelled"
    | "Expired";
  createdAt: string | null;
  verifiedAt: string | null;
}

export interface ManagerBusinessProfile {
  name: string;
  slug: string | null;
  description: string;
  contactNumber: string | null;
  address: {
    addressLine: string;
    city: string;
    postalCode: string;
    country: string;
  };
  imageUrl: string | null;
}

export function fetchManagerOverview(signal?: AbortSignal) {
  return apiRequest<ManagerOverview>("/analytics/manager", { signal });
}

export function fetchManagerPayments(query: {
  page: number;
  paymentStatus?: string;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<ManagerPayment[]>> {
  const search = new URLSearchParams({
    page: String(query.page),
    limit: "10",
  });
  if (query.paymentStatus && query.paymentStatus !== "all") {
    search.set("paymentStatus", query.paymentStatus);
  }
  return authenticatedApiRequest(`/manager/payments?${search.toString()}`, {
    signal: query.signal,
  });
}

export function fetchManagerBusinessProfile(signal?: AbortSignal) {
  return apiRequest<ManagerBusinessProfile | null>(
    "/manager/business-profile",
    {
      signal,
    },
  );
}

export function updateManagerBusinessProfile(input: {
  name: string;
  description: string;
  contactNumber: string | null;
  address: ManagerBusinessProfile["address"];
}) {
  return apiRequest<ManagerBusinessProfile>("/manager/business-profile", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function uploadManagerBusinessImage(file: File) {
  const body = new FormData();
  body.set("file", file);
  return apiRequest<ManagerBusinessProfile>("/manager/business-profile/image", {
    method: "POST",
    body,
  });
}

export function fetchManagerProfile(signal?: AbortSignal) {
  return apiRequest<CustomerProfile>("/profiles/me", { signal });
}

export function updateManagerPersonalProfile(input: {
  name: string;
  phone: string | null;
}) {
  return apiRequest<CustomerProfile>("/profiles/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function uploadManagerPersonalImage(file: File) {
  const body = new FormData();
  body.set("file", file);
  return apiRequest<CustomerProfile>("/profiles/me/image", {
    method: "POST",
    body,
  });
}
