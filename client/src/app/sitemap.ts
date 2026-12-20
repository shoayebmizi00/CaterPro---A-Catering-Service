import type { MetadataRoute } from "next";
import { apiBaseUrl } from "@/lib/api-config";
import { publicSiteUrl } from "@/lib/site-config";

const publicPaths = [
  { path: "/", priority: 1, changeFrequency: "weekly" as const },
  { path: "/packages", priority: 0.8, changeFrequency: "daily" as const },
  { path: "/about", priority: 0.6, changeFrequency: "monthly" as const },
  { path: "/contact", priority: 0.6, changeFrequency: "monthly" as const },
];

interface PublishedPackageSummary {
  id: string;
  updatedAt?: string;
}

async function fetchPublishedPackages(): Promise<PublishedPackageSummary[]> {
  try {
    const response = await fetch(
      `${apiBaseUrl}/packages?page=1&limit=100&sort=newest`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    if (
      !payload ||
      typeof payload !== "object" ||
      !("data" in payload) ||
      !Array.isArray(payload.data)
    ) {
      return [];
    }
    return payload.data.filter(
      (item): item is PublishedPackageSummary =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as { id?: unknown }).id === "string" &&
        /^[a-f\d]{24}$/i.test((item as { id: string }).id),
    );
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!publicSiteUrl) {
    return [];
  }

  const now = new Date();
  const packages = await fetchPublishedPackages();
  const staticEntries: MetadataRoute.Sitemap = publicPaths.map(
    ({ path, priority, changeFrequency }) => ({
      url: new URL(path, publicSiteUrl).toString(),
      lastModified: now,
      changeFrequency,
      priority,
    }),
  );
  const packageEntries: MetadataRoute.Sitemap = packages.map((item) => {
    const updatedAt = item.updatedAt ? new Date(item.updatedAt) : null;
    return {
      url: new URL(
        `/packages/${encodeURIComponent(item.id)}`,
        publicSiteUrl,
      ).toString(),
      lastModified:
        updatedAt && Number.isFinite(updatedAt.getTime()) ? updatedAt : now,
      changeFrequency: "weekly",
      priority: 0.7,
    };
  });

  return [...staticEntries, ...packageEntries];
}
