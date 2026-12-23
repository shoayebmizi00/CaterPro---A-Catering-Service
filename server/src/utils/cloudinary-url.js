export function parseCloudinaryUrl(value) {
  if (typeof value !== "string") return null;

  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== "cloudinary:") return null;
  if (parsed.pathname && parsed.pathname !== "/") return null;
  if (parsed.search || parsed.hash) return null;
  if (!parsed.hostname || !parsed.username || !parsed.password) return null;

  try {
    return {
      cloudName: decodeURIComponent(parsed.hostname),
      apiKey: decodeURIComponent(parsed.username),
      apiSecret: decodeURIComponent(parsed.password),
    };
  } catch {
    return null;
  }
}
