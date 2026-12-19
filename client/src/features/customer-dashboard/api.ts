import {
  authenticatedApiRequest,
  apiRequest,
  type ApiSuccessEnvelope,
} from "@/lib/api-client";
import type { CustomerBooking } from "@/features/bookings/api";

export interface CustomerOverview {
  totalBookings: number;
  pendingRequests: number;
  confirmedBookings: number;
  completedEvents: number;
  cancelledBookings: number;
  /** Contracted value of Completed bookings — money received is totalAmountPaid. */
  completedBookingAmount: string;
  /** Net received = grossAmountCollected - totalAmountRefunded. */
  totalAmountPaid: string;
  grossAmountCollected: string;
  totalAmountRefunded: string;
  paymentBreakdown: {
    received: { count: number; amount: string };
    refunded: { count: number; amount: string };
    pending: { count: number; amount: string };
    failed: { count: number; amount: string };
    total: number;
  };
  recentBookings: CustomerBooking[];
}

export interface CustomerPayment {
  id: string;
  transactionId: string;
  bookingId: string;
  bookingReference: string;
  eventDate: string | null;
  amount: string;
  currency: string;
  provider: string;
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

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  profileImageUrl: string | null;
  role: "admin" | "manager" | "customer";
  status: "active" | "inactive";
}

export function fetchCustomerOverview(signal?: AbortSignal) {
  return apiRequest<CustomerOverview>("/analytics/customer", { signal });
}

export function fetchCustomerPayments(query: {
  page: number;
  paymentStatus?: string;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<CustomerPayment[]>> {
  const search = new URLSearchParams({
    page: String(query.page),
    limit: "10",
  });
  if (query.paymentStatus && query.paymentStatus !== "all") {
    search.set("paymentStatus", query.paymentStatus);
  }
  return authenticatedApiRequest(`/payments?${search.toString()}`, {
    signal: query.signal,
  });
}

export function fetchCustomerProfile(signal?: AbortSignal) {
  return apiRequest<CustomerProfile>("/profiles/me", { signal });
}

export function updateCustomerProfile(input: {
  name: string;
  phone: string | null;
}) {
  return apiRequest<CustomerProfile>("/profiles/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function uploadCustomerProfileImage(file: File) {
  const body = new FormData();
  body.set("file", file);
  return apiRequest<CustomerProfile>("/profiles/me/image", {
    method: "POST",
    body,
  });
}
