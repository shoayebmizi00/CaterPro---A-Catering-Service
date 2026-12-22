import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, Phone, Sprout } from "lucide-react";
import { PageContainer } from "./containers";
import { NewsletterSignup } from "@/features/contact/newsletter-signup";
import { publicContact, publicSocialLinks } from "@/lib/site-config";

function SocialIcon({ label }: { label: string }) {
  const commonProps = {
    "aria-hidden": true,
    viewBox: "0 0 24 24",
    width: 16,
    height: 16,
  } as const;

  if (label === "Instagram") {
    return (
      <svg
        {...commonProps}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    );
  }
  if (label === "Facebook") {
    return (
      <svg
        {...commonProps}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    );
  }
  if (label === "LinkedIn") {
    return (
      <svg
        {...commonProps}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect width="4" height="12" x="2" y="9" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    );
  }
  return (
    <svg {...commonProps} fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function SiteFooter() {
  const hasPublishedContact = Boolean(
    publicContact.email || publicContact.phone || publicContact.address,
  );

  return (
    <footer className="border-border/80 bg-card/60 relative border-t">
      <div
        aria-hidden="true"
        className="via-brand-gold/50 pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent to-transparent"
      />
      <PageContainer className="grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.2fr_0.65fr_0.95fr_1.05fr] lg:items-start lg:gap-12">
        <div className="max-w-sm">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="bg-brand-forest text-primary-foreground ring-brand-gold/40 ring-offset-background flex size-10 items-center justify-center rounded-full ring-1 ring-offset-2">
              <Sprout aria-hidden="true" size={18} />
            </span>
            <span className="font-display text-2xl tracking-tight">
              CaterPro
            </span>
          </Link>
          <p className="text-muted-foreground mt-4 max-w-md text-sm leading-6">
            Thoughtful catering for gatherings worth remembering. Compare
            verified packages, book with confidence, and follow every event from
            one calm dashboard.
          </p>
          {publicSocialLinks.length > 0 && (
            <nav
              aria-label="Social media"
              className="mt-6 flex flex-wrap gap-2"
            >
              {publicSocialLinks.map(({ label, url }) => (
                <a
                  key={label}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`CaterPro on ${label}`}
                  className="border-border/80 bg-background/60 text-muted-foreground hover:border-brand-gold/60 hover:bg-brand-forest hover:text-primary-foreground focus-visible:ring-ring inline-flex size-10 items-center justify-center rounded-full border transition-colors outline-none focus-visible:ring-3"
                >
                  <SocialIcon label={label} />
                </a>
              ))}
            </nav>
          )}
        </div>

        <nav aria-label="Footer navigation" className="text-sm">
          <p className="font-display text-xl">Explore</p>
          <div className="mt-4 grid gap-1.5">
            <Link
              className="text-muted-foreground hover:text-foreground inline-flex min-h-8 items-center transition-colors"
              href="/packages"
            >
              Catering services
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground inline-flex min-h-8 items-center transition-colors"
              href="/about"
            >
              About us
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground inline-flex min-h-8 items-center transition-colors"
              href="/dashboard"
            >
              Dashboard
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground inline-flex min-h-8 items-center transition-colors"
              href="/login"
            >
              Login
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground inline-flex min-h-8 items-center gap-1 transition-colors"
              href="/register"
            >
              Register <ArrowUpRight aria-hidden="true" size={13} />
            </Link>
          </div>
        </nav>

        <div className="text-sm">
          <p className="font-display text-xl">Contact</p>
          {hasPublishedContact ? (
            <address className="mt-4 grid gap-3 not-italic">
              {publicContact.email && (
                <a
                  className="text-muted-foreground hover:text-foreground flex items-start gap-2.5 transition-colors"
                  href={`mailto:${publicContact.email}`}
                >
                  <Mail
                    aria-hidden="true"
                    className="text-brand-forest mt-0.5 shrink-0"
                    size={15}
                  />
                  <span className="break-all">{publicContact.email}</span>
                </a>
              )}
              {publicContact.phone && (
                <a
                  className="text-muted-foreground hover:text-foreground flex items-start gap-2.5 transition-colors"
                  href={`tel:${publicContact.phone.replace(/[^+\d]/g, "")}`}
                >
                  <Phone
                    aria-hidden="true"
                    className="text-brand-forest mt-0.5 shrink-0"
                    size={15}
                  />
                  <span>{publicContact.phone}</span>
                </a>
              )}
              {publicContact.address && (
                <span className="text-muted-foreground flex items-start gap-2.5">
                  <MapPin
                    aria-hidden="true"
                    className="text-brand-forest mt-0.5 shrink-0"
                    size={15}
                  />
                  <span>{publicContact.address}</span>
                </span>
              )}
            </address>
          ) : (
            <p className="text-muted-foreground mt-4 text-sm leading-6">
              Questions about a package, an event, or partnering with CaterPro?
              Send the team a note and the right person will follow up.
            </p>
          )}
          <Link
            href="/contact"
            className="text-brand-forest mt-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
          >
            Contact form <ArrowUpRight aria-hidden="true" size={14} />
          </Link>
        </div>

        <div className="border-border/80 bg-background/70 max-w-sm rounded-2xl border p-5">
          <NewsletterSignup />
        </div>

        <p className="text-muted-foreground border-border/80 border-t pt-5 text-xs md:col-span-2 lg:col-span-4">
          © 2026 CaterPro. Made for meaningful gatherings.
        </p>
      </PageContainer>
    </footer>
  );
}
