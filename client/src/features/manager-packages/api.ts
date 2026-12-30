import { apiRequest } from "@/lib/api-client";

export interface ManagerPackageImage {
  publicId: string;
  url: string;
  width: number;
  height: number;
  sortOrder: number;
}

export interface ManagerMenuItem {
  name: string;
  description: string;
  category: "Appetizer" | "Main Course" | "Dessert" | "Beverage" | "Other";
  image: Omit<ManagerPackageImage, "sortOrder"> | null;
  sortOrder: number;
}

export interface ManagerPackage {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: { id: string; name: string; slug: string } | null;
  pricePerPerson: string;
  currency: string;
  minGuestCount: number;
  images: ManagerPackageImage[];
  menuItems: ManagerMenuItem[];
  additionalInformation: string;
  publicationStatus: "draft" | "published" | "archived";
  isActive: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ManagerPackageImageInput {
  publicId: string;
  sortOrder: number;
}

export interface ManagerMenuItemInput {
  name: string;
  description: string;
  category: ManagerMenuItem["category"];
  imagePublicId: string | null;
  sortOrder: number;
}

export interface ManagerPackageInput {
  name: string;
  description: string;
  categoryId: string;
  pricePerPerson: string;
  minGuestCount: number;
  images: ManagerPackageImageInput[];
  menuItems: ManagerMenuItemInput[];
  additionalInformation: string;
  publicationStatus: "draft" | "published";
}

export interface UploadedPackageImage {
  publicId: string;
  url: string;
  width: number;
  height: number;
  format: string;
}

export async function fetchManagerPackages(query: {
  q?: string;
  status?: string;
  signal?: AbortSignal;
}) {
  const search = new URLSearchParams({ page: "1", limit: "100" });
  if (query.q) search.set("q", query.q);
  if (query.status && query.status !== "all") {
    search.set("status", query.status);
  }
  return apiRequest<ManagerPackage[]>(
    `/manager/packages?${search.toString()}`,
    { signal: query.signal },
  );
}

export function fetchManagerPackage(packageId: string, signal?: AbortSignal) {
  return apiRequest<ManagerPackage>(
    `/manager/packages/${encodeURIComponent(packageId)}`,
    { signal },
  );
}

export function uploadManagerPackageImage(file: File) {
  const body = new FormData();
  body.append("file", file);
  return apiRequest<UploadedPackageImage>("/manager/packages/uploads", {
    method: "POST",
    body,
  });
}

export function cleanupManagerPackageImages(publicIds: string[]) {
  return apiRequest<{ deleted: number }>("/manager/packages/uploads", {
    method: "DELETE",
    body: JSON.stringify({ publicIds }),
  });
}

export function createManagerPackage(input: ManagerPackageInput) {
  return apiRequest<ManagerPackage>("/manager/packages", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateManagerPackage(
  packageId: string,
  input: ManagerPackageInput,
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
  };
  return apiRequest<ManagerPackage>(
    `/manager/packages/${encodeURIComponent(packageId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(changes),
    },
  );
}

export function updateManagerPackageStatus(
  packageId: string,
  status: "draft" | "published" | "archived",
) {
  return apiRequest<ManagerPackage>(
    `/manager/packages/${encodeURIComponent(packageId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}

export function archiveManagerPackage(packageId: string) {
  return apiRequest<ManagerPackage>(
    `/manager/packages/${encodeURIComponent(packageId)}`,
    { method: "DELETE" },
  );
}
