const configuredApiUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!configuredApiUrl) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL must be configured for authentication.",
  );
}

const parsedApiUrl = new URL(configuredApiUrl);
const apiPath = parsedApiUrl.pathname.replace(/\/$/, "");

if (!apiPath.endsWith("/api/v1") || parsedApiUrl.search || parsedApiUrl.hash) {
  throw new Error("NEXT_PUBLIC_API_BASE_URL must end with the /api/v1 path.");
}

if (
  process.env.NODE_ENV === "production" &&
  parsedApiUrl.protocol !== "https:"
) {
  throw new Error("The production API URL must use HTTPS.");
}

export const apiBaseUrl = `${parsedApiUrl.origin}${apiPath}`;
const configuredAuthUrl =
  process.env.NEXT_PUBLIC_AUTH_BASE_URL ??
  process.env.NEXT_PUBLIC_SITE_URL ??
  "http://localhost:3000";
const parsedAuthUrl = new URL(configuredAuthUrl);

if (
  parsedAuthUrl.pathname !== "/" ||
  parsedAuthUrl.search ||
  parsedAuthUrl.hash
) {
  throw new Error(
    "NEXT_PUBLIC_AUTH_BASE_URL must be an origin without a path.",
  );
}

if (
  process.env.NODE_ENV === "production" &&
  parsedAuthUrl.protocol !== "https:"
) {
  throw new Error("The production authentication URL must use HTTPS.");
}

export const authBaseUrl = parsedAuthUrl.origin;
