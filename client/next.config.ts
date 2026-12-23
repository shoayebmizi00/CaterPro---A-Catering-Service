import type { NextConfig } from "next";

function getTrimmedEnv(name: string) {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function getFirstEnv(...names: string[]) {
  for (const name of names) {
    const value = getTrimmedEnv(name);
    if (value) return value;
  }
  return undefined;
}

function parseUrl(value: string, name: string) {
  try {
    return new URL(value);
  } catch {
    throw new Error(`${name} must be a valid absolute URL.`);
  }
}

function getVercelProductionOrigin() {
  const hostname = getTrimmedEnv("VERCEL_PROJECT_PRODUCTION_URL");
  if (!hostname) return undefined;
  const candidate = /^https?:\/\//i.test(hostname)
    ? hostname
    : `https://${hostname}`;
  try {
    const url = new URL(candidate);
    return url.origin;
  } catch {
    return undefined;
  }
}

const apiBaseUrl =
  getTrimmedEnv("NEXT_PUBLIC_API_BASE_URL") ?? "http://localhost:5000/api/v1";
const apiOrigin = parseUrl(apiBaseUrl, "NEXT_PUBLIC_API_BASE_URL");

if (
  process.env.NODE_ENV === "production" &&
  !getTrimmedEnv("NEXT_PUBLIC_API_BASE_URL")
) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL must be set to a non-empty HTTPS /api/v1 URL for production builds.",
  );
}

const authBaseUrl =
  getFirstEnv("NEXT_PUBLIC_AUTH_BASE_URL", "NEXT_PUBLIC_SITE_URL") ??
  getVercelProductionOrigin() ??
  "http://localhost:3000";
const authOrigin = parseUrl(authBaseUrl, "NEXT_PUBLIC_AUTH_BASE_URL");

const siteBaseUrl =
  getFirstEnv("NEXT_PUBLIC_SITE_URL") ??
  getVercelProductionOrigin() ??
  authOrigin.origin;
const siteOrigin = parseUrl(siteBaseUrl, "NEXT_PUBLIC_SITE_URL");

const nextConfig: NextConfig = {
  // Normalize public URLs so blank or whitespace-only Vercel variables do not
  // reach new URL() and derived production origins are available to the client.
  env: {
    NEXT_PUBLIC_AUTH_BASE_URL: authOrigin.origin,
    NEXT_PUBLIC_SITE_URL: siteOrigin.origin,
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "i.ibb.co",
      },
      {
        protocol: "https",
        hostname: "i.ibb.co.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: authOrigin.protocol === "https:" ? "https" : "http",
        hostname: authOrigin.hostname,
        port: authOrigin.port,
        pathname: "/uploads/**",
      },
      {
        protocol: apiOrigin.protocol === "https:" ? "https" : "http",
        hostname: apiOrigin.hostname,
        port: apiOrigin.port,
        pathname: "/uploads/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${apiOrigin.origin}/api/auth/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${apiOrigin.origin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
