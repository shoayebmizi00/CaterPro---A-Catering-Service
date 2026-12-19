import { publicApiRequest } from "@/lib/api-client";
import { apiBaseUrl } from "@/lib/api-config";
import type {
  PageMeta,
  PublicCategory,
  PublicPackage,
  PublicPackageDetail,
} from "./types";

export async function fetchPublicCategories(signal?: AbortSignal) {
  return publicApiRequest<PublicCategory[]>(
    "/categories?page=1&limit=100&sort=name",
    { signal },
  );
}

export async function fetchPublicPackages(query: string, signal?: AbortSignal) {
  return publicApiRequest<PublicPackage[]>(`/packages?${query}`, { signal });
}

export async function fetchPublicFeaturedPackages(
  query: string,
  signal?: AbortSignal,
) {
  return publicApiRequest<PublicPackage[]>(`/packages/featured?${query}`, {
    signal,
  });
}

export async function fetchPublicPackage(
  packageId: string,
  signal?: AbortSignal,
) {
  return publicApiRequest<PublicPackageDetail>(
    `/packages/${encodeURIComponent(packageId)}`,
    { signal },
  );
}

export function getPageMeta(
  meta: Record<string, unknown>,
): PageMeta | undefined {
  const { page, limit, total, totalPages, hasNextPage, hasPreviousPage } = meta;

  if (
    typeof page !== "number" ||
    typeof limit !== "number" ||
    typeof total !== "number" ||
    typeof totalPages !== "number" ||
    typeof hasNextPage !== "boolean" ||
    typeof hasPreviousPage !== "boolean"
  ) {
    return undefined;
  }

  return { page, limit, total, totalPages, hasNextPage, hasPreviousPage };
}

export function formatPrice(price: string, currency: string) {
  const numericPrice = Number(price);
  if (!Number.isFinite(numericPrice)) {
    return `${price} ${currency}`;
  }

  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(numericPrice);
}

export function isSupportedImageUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const parsedUrl = new URL(url);
    if (
      parsedUrl.protocol === "https:" &&
      parsedUrl.hostname === "res.cloudinary.com"
    ) {
      return true;
    }

    return (
      parsedUrl.origin === new URL(apiBaseUrl).origin &&
      /^\/uploads\/(?:packages|profiles|business-profiles)\//.test(
        parsedUrl.pathname,
      )
    );
  } catch {
    return false;
  }
}
