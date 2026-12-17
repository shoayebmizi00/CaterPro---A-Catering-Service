import type { MetadataRoute } from "next";
import { publicSiteUrl } from "@/lib/site-config";

const publicPaths = ["/", "/packages", "/about", "/contact"];

export default function sitemap(): MetadataRoute.Sitemap {
  if (!publicSiteUrl) {
    return [];
  }

  const lastModified = new Date();
  return publicPaths.map((path) => ({
    url: new URL(path, publicSiteUrl).toString(),
    lastModified,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
