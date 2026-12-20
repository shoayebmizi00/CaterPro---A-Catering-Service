function getSecureUrl(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function getTrimmedText(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function getEmail(value: string | undefined) {
  const email = getTrimmedText(value);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return undefined;
  return email;
}

export const publicSiteUrl = getSecureUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const publicContact = {
  email: getEmail(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  phone: getTrimmedText(process.env.NEXT_PUBLIC_CONTACT_PHONE),
  address: getTrimmedText(process.env.NEXT_PUBLIC_CONTACT_ADDRESS),
};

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
  {
    label: "X",
    url: getSecureUrl(process.env.NEXT_PUBLIC_X_URL),
  },
].filter((link): link is { label: string; url: string } => Boolean(link.url));
