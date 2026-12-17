const configuredApiUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!configuredApiUrl) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL must be configured for authentication.",
  );
}

const parsedApiUrl = new URL(configuredApiUrl);
const apiPath = parsedApiUrl.pathname.replace(/\/$/, "");

if (!apiPath.endsWith("/api/v1") || parsedApiUrl.search || parsedApiUrl.hash) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL must end with the /api/v1 path.",
  );
}

if (
  process.env.NODE_ENV === "production" &&
  parsedApiUrl.protocol !== "https:"
) {
  throw new Error("The production API URL must use HTTPS.");
}

export const apiBaseUrl = `${parsedApiUrl.origin}${apiPath}`;
export const authBaseUrl = `${parsedApiUrl.origin}${apiPath.slice(0, -7)}`;
