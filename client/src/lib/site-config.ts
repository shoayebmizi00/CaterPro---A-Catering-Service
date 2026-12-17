function getSecureUrl(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export const publicSiteUrl = getSecureUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const publicSocialLinks = [
  {
    label: "Instagram",
    url: getSecureUrl(process.env.NEXT_PUBLIC_INSTAGRAM_URL),
  },
  {
    label: "Facebook",
    url: getSecureUrl(process.env.NEXT_PUBLIC_FACEBOOK_URL),
  },
  {
    label: "LinkedIn",
    url: getSecureUrl(process.env.NEXT_PUBLIC_LINKEDIN_URL),
  },
].filter((link): link is { label: string; url: string } => Boolean(link.url));
