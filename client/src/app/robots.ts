import type { MetadataRoute } from "next";
import { publicSiteUrl } from "@/lib/site-config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/api/"],
    },
    ...(publicSiteUrl
      ? { sitemap: new URL("/sitemap.xml", publicSiteUrl).toString() }
      : {}),
  };
}
