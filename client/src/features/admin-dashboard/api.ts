import {
  apiRequest,
  authenticatedApiRequest,
  type ApiSuccessEnvelope,
} from "@/lib/api-client";
import type { CustomerProfile } from "@/features/customer-dashboard/api";
import type {
  ManagerMenuItem,
  ManagerPackage,
  ManagerPackageInput,
  UploadedPackageImage,
} from "@/features/manager-packages/api";

export interface AdminActivity {
  id: string;
  actorId: string;
  action: string;
  actorName: string | null;
  resourceType: string;
  resourceId: string | null;
  details: Record<string, unknown>;
  createdAt: string | null;
}

export interface AdminOverview {
  totalCustomers: number;
  totalManagers: number;
  totalPackages: number;
  totalBookings: number;
  completedEvents: number;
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
  paymentStatusDistribution: Array<{
    status: string;
    count: number;
    amount: string;
  }>;
  monthlyRevenue: Array<{ month: string; amount: string }>;
  bookingTrends: Array<{ month: string; count: number }>;
  bookingStatusDistribution: Array<{ status: string; count: number }>;
  popularPackages: Array<{ name: string; bookings: number }>;
  recentActivity: AdminActivity[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  phone: string | null;
  role: "admin" | "manager" | "customer";
  status: "active" | "inactive" | "pending";
  managerApplication: {
    status: "none" | "pending" | "approved" | "rejected";
    businessName: string | null;
    message: string;
    submittedAt: string | null;
    reviewedAt: string | null;
    reviewedBy: string | null;
  };
  businessProfile: {
    name: string;
    description: string;
    contactNumber: string | null;
    address: {
      addressLine: string;
      city: string;
      postalCode: string;
      country: string;
    } | null;
    imageUrl: string | null;
  } | null;
  createdAt: string | null;
  updatedAt: string | null;
  associatedPackages?: Array<{
    id: string;
    name: string;
    publicationStatus: "draft" | "published" | "archived";
    pricePerPerson: string;
    createdAt: string | null;
  }>;
  associatedBookings?: Array<{
    id: string;
    eventType: string;
    eventDate: string | null;
    packageName: string;
    totalAmount: string;
    bookingStatus: string;
    paymentStatus: string;
    createdAt: string | null;
  }>;
  associatedBookingCount?: number;
}

export interface AdminPackage extends ManagerPackage {
  manager: {
    id: string;
    name: string;
    email: string;
    status: string;
    businessName: string | null;
  } | null;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: { url: string; publicId: string } | null;
  icon: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminBooking {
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
    description: string;
    categoryName: string;
    images: Array<{ url: string; sortOrder: number }>;
  };
  menuSnapshot: ManagerMenuItem[];
  pricePerPerson: string;
  totalAmount: string;
  currency: string;
  bookingStatus: string;
  paymentStatus: string;
  createdAt: string | null;
  updatedAt: string | null;
  statusHistory: Array<{
    from: string | null;
    to: string;
    actorRole: string;
    reason: string | null;
    changedAt: string | null;
  }>;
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
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    image: string | null;
  } | null;
  manager: {
    id: string;
    name: string;
    email: string;
    status: string;
    businessName: string | null;
  } | null;
  payments?: Array<{
    id: string;
    transactionId: string;
    amount: string;
    currency: string;
    provider: string;
    paymentStatus: string;
    createdAt: string | null;
    verifiedAt: string | null;
  }>;
}

export interface AdminPayment {
  id: string;
  transactionId: string;
  bookingId: string;
  bookingReference: string;
  eventDate: string | null;
  customer: { id: string; name: string; email: string } | null;
  manager: { id: string; name: string; businessName: string | null } | null;
  amount: string;
  currency: string;
  provider: string;
  paymentMethod: string | null;
  paymentStatus: string;
  verified: boolean;
  createdAt: string | null;
  verifiedAt: string | null;
}

function queryString(values: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value) search.set(key, value);
  }
  return search.toString();
}

export function fetchAdminOverview(signal?: AbortSignal) {
  return apiRequest<AdminOverview>("/analytics/admin", { signal });
}

export function fetchAdminUsers(query: {
  role?: "admin" | "manager" | "customer";
  status?: string;
  managerApplicationStatus?: "pending" | "approved" | "rejected";
  q?: string;
  page: number;
  limit?: number;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<AdminUser[]>> {
  const search = queryString({
    role: query.role,
    status: query.status === "all" ? undefined : query.status,
    managerApplicationStatus: query.managerApplicationStatus,
    q: query.q || undefined,
    page: String(query.page),
    limit: String(query.limit ?? 10),
  });
  return authenticatedApiRequest(`/admin/users?${search}`, {
    signal: query.signal,
  });
}

export function reviewAdminManagerApplication(
  userId: string,
  decision: "approved" | "rejected",
) {
  return apiRequest<AdminUser>(
    `/admin/users/${encodeURIComponent(userId)}/manager-application`,
    { method: "PATCH", body: JSON.stringify({ decision }) },
  );
}

export function fetchAdminUser(userId: string, signal?: AbortSignal) {
  return apiRequest<AdminUser>(`/admin/users/${encodeURIComponent(userId)}`, {
    signal,
  });
}

export function updateAdminUserRole(userId: string, role: AdminUser["role"]) {
  return apiRequest<AdminUser>(
    `/admin/users/${encodeURIComponent(userId)}/role`,
    { method: "PATCH", body: JSON.stringify({ role }) },
  );
}

export function updateAdminUserStatus(
  userId: string,
  status: "active" | "inactive",
) {
  return apiRequest<AdminUser>(
    `/admin/users/${encodeURIComponent(userId)}/status`,
    { method: "PATCH", body: JSON.stringify({ status }) },
  );
}

export function approveAdminManager(userId: string) {
  return apiRequest<AdminUser>(
    `/admin/users/${encodeURIComponent(userId)}/manager-approval`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

export function createAdminManager(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}) {
  return apiRequest<AdminUser>("/admin/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchAdminPackages(query: {
  q?: string;
  categoryId?: string;
  managerId?: string;
  status?: string;
  page: number;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<AdminPackage[]>> {
  const search = queryString({
    q: query.q || undefined,
    categoryId: query.categoryId === "all" ? undefined : query.categoryId,
    managerId: query.managerId === "all" ? undefined : query.managerId,
    status: query.status === "all" ? undefined : query.status,
    page: String(query.page),
    limit: "10",
  });
  return authenticatedApiRequest(`/admin/packages?${search}`, {
    signal: query.signal,
  });
}

export function fetchAdminPackage(packageId: string, signal?: AbortSignal) {
  return apiRequest<AdminPackage>(
    `/admin/packages/${encodeURIComponent(packageId)}`,
    { signal },
  );
}

export function moderateAdminPackage(
  packageId: string,
  status: AdminPackage["publicationStatus"],
) {
  return apiRequest<AdminPackage>(
    `/admin/packages/${encodeURIComponent(packageId)}/status`,
    { method: "PATCH", body: JSON.stringify({ status }) },
  );
}

export function updateAdminPackage(
  packageId: string,
  input: ManagerPackageInput & { isFeatured?: boolean },
) {
  const changes = {
    name: input.name,
    description: input.description,
    categoryId: input.categoryId,
    pricePerPerson: input.pricePerPerson,
    minGuestCount: input.minGuestCount,
    images: input.images,
    menuItems: input.menuItems,
    additionalInformation: input.additionalInformation,
    ...(typeof input.isFeatured === "boolean"
      ? { isFeatured: input.isFeatured }
      : {}),
  };
  return apiRequest<AdminPackage>(
    `/admin/packages/${encodeURIComponent(packageId)}`,
    { method: "PATCH", body: JSON.stringify(changes) },
  );
}

export function uploadAdminPackageImage(packageId: string, file: File) {
  const body = new FormData();
  body.append("file", file);
  return apiRequest<UploadedPackageImage>(
    `/admin/packages/${encodeURIComponent(packageId)}/uploads`,
    { method: "POST", body },
  );
}

export function cleanupAdminPackageImages(
  packageId: string,
  publicIds: string[],
) {
  return apiRequest<{ deleted: number }>(
    `/admin/packages/${encodeURIComponent(packageId)}/uploads`,
    { method: "DELETE", body: JSON.stringify({ publicIds }) },
  );
}

export function fetchAdminCategories(query: {
  page?: number;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<AdminCategory[]>> {
  const search = queryString({
    activeOnly: "false",
    page: String(query.page ?? 1),
    limit: "100",
    sort: "name",
  });
  return authenticatedApiRequest(`/categories?${search}`, {
    signal: query.signal,
  });
}

export function createAdminCategory(input: {
  name: string;
  slug: string;
  description: string;
  image: { url: string; publicId: string } | null;
  icon: string | null;
}) {
  return apiRequest<AdminCategory>("/categories", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAdminCategory(
  categoryId: string,
  input: Partial<{
    name: string;
    slug: string;
    description: string;
    image: { url: string; publicId: string } | null;
    icon: string | null;
    isActive: boolean;
  }>,
) {
  return apiRequest<AdminCategory>(
    `/categories/${encodeURIComponent(categoryId)}`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
}

export function deactivateAdminCategory(categoryId: string) {
  return apiRequest<AdminCategory>(
    `/categories/${encodeURIComponent(categoryId)}`,
    { method: "DELETE" },
  );
}

export function fetchAdminBookings(query: {
  page: number;
  q?: string;
  managerId?: string;
  bookingStatus?: string;
  paymentStatus?: string;
  issueStatus?: string;
  eventDateFrom?: string;
  eventDateTo?: string;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<AdminBooking[]>> {
  const search = queryString({
    page: String(query.page),
    limit: "10",
    q: query.q || undefined,
    managerId: query.managerId === "all" ? undefined : query.managerId,
    bookingStatus:
      query.bookingStatus === "all" ? undefined : query.bookingStatus,
    paymentStatus:
      query.paymentStatus === "all" ? undefined : query.paymentStatus,
    issueStatus: query.issueStatus === "all" ? undefined : query.issueStatus,
    eventDateFrom: query.eventDateFrom || undefined,
    eventDateTo: query.eventDateTo || undefined,
  });
  return authenticatedApiRequest(`/admin/bookings?${search}`, {
    signal: query.signal,
  });
}

export function fetchAdminBooking(bookingId: string, signal?: AbortSignal) {
  return apiRequest<AdminBooking>(
    `/admin/bookings/${encodeURIComponent(bookingId)}`,
    { signal },
  );
}

export function recordAdminBookingInvestigation(
  bookingId: string,
  reason: string,
) {
  return apiRequest<{ bookingId: string; recorded: boolean }>(
    `/admin/bookings/${encodeURIComponent(bookingId)}/investigations`,
    { method: "POST", body: JSON.stringify({ reason }) },
  );
}

export function resolveAdminBookingIssue(
  bookingId: string,
  input: { status: "Resolved" | "Dismissed"; resolutionNote: string },
) {
  return apiRequest<AdminBooking>(
    `/admin/bookings/${encodeURIComponent(bookingId)}/issue`,
    { method: "PATCH", body: JSON.stringify(input) },
  );
}

export function cancelAdminBooking(bookingId: string, reason: string) {
  return apiRequest<AdminBooking>(
    `/admin/bookings/${encodeURIComponent(bookingId)}/cancel`,
    { method: "PATCH", body: JSON.stringify({ reason }) },
  );
}

export function fetchAdminPayments(query: {
  page: number;
  q?: string;
  paymentStatus?: string;
  from?: string;
  to?: string;
  signal?: AbortSignal;
}): Promise<ApiSuccessEnvelope<AdminPayment[]>> {
  const search = queryString({
    page: String(query.page),
    limit: "10",
    q: query.q || undefined,
    paymentStatus:
      query.paymentStatus === "all" ? undefined : query.paymentStatus,
    from: query.from || undefined,
    to: query.to || undefined,
  });
  return authenticatedApiRequest(`/admin/transactions?${search}`, {
    signal: query.signal,
  });
}

export function fetchAdminPayment(paymentId: string, signal?: AbortSignal) {
  return apiRequest<AdminPayment>(
    `/admin/transactions/${encodeURIComponent(paymentId)}`,
    { signal },
  );
}

export function recordAdminPaymentInvestigation(
  paymentId: string,
  reason: string,
) {
  return apiRequest<{ paymentId: string; recorded: boolean }>(
    `/admin/transactions/${encodeURIComponent(paymentId)}/investigations`,
    { method: "POST", body: JSON.stringify({ reason }) },
  );
}

export function fetchAdminProfile(signal?: AbortSignal) {
  return apiRequest<CustomerProfile>("/profiles/me", { signal });
}

export function updateAdminProfile(input: {
  name: string;
  phone: string | null;
}) {
  return apiRequest<CustomerProfile>("/profiles/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function uploadAdminProfileImage(file: File) {
  const body = new FormData();
  body.set("file", file);
  return apiRequest<CustomerProfile>("/profiles/me/image", {
    method: "POST",
    body,
  });
}
