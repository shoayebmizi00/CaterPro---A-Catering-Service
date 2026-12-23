import { apiBaseUrl, authBaseUrl } from "./api-config";

const uploadPathPattern =
  /^\/uploads\/(?:packages|profiles|business-profiles)\//;
const trustedUploadOrigins = new Set([
  new URL(apiBaseUrl).origin,
  new URL(authBaseUrl).origin,
]);

function isTrustedLocalUpload(parsedUrl: URL) {
  return (
    trustedUploadOrigins.has(parsedUrl.origin) &&
    uploadPathPattern.test(parsedUrl.pathname)
  );
}

export function isLocalUploadUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    return isTrustedLocalUpload(new URL(url));
  } catch {
    return false;
  }
}

export function getNextImageSrc(url: string): string {
  if (!isLocalUploadUrl(url)) return url;
  return new URL(url).pathname;
}

const supportedImageHosts = new Set([
  "res.cloudinary.com",
  "i.ibb.co",
  "i.ibb.co.com",
]);

export function isSupportedImageUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const parsedUrl = new URL(url);
    if (
      parsedUrl.protocol === "https:" &&
      supportedImageHosts.has(parsedUrl.hostname.toLowerCase())
    ) {
      return true;
    }

    return isTrustedLocalUpload(parsedUrl);
  } catch {
    return false;
  }
}
