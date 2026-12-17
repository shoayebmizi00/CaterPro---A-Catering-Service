export function getSafeCallbackPath(
  callbackURL: string | null,
  origin: string,
) {
  if (!callbackURL) return "/dashboard";

  try {
    const destination = new URL(callbackURL, origin);
    if (destination.origin !== origin) return "/dashboard";
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return "/dashboard";
  }
}
