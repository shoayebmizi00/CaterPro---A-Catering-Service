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

export function getRoleLandingPath(role: string | null | undefined) {
  if (role === "customer") return "/";
  if (role === "manager") return "/dashboard/manager";
  if (role === "admin") return "/dashboard/admin";
  return "/dashboard";
}

export function resolvePostAuthPath(
  callbackURL: string | null,
  origin: string,
  role: string | null | undefined,
) {
  const callbackPath = getSafeCallbackPath(callbackURL, origin);
  if (callbackPath !== "/dashboard") return callbackPath;
  return getRoleLandingPath(role);
}
