import Link from "next/link";
import { ArrowUpRight, Sprout } from "lucide-react";
import { PageContainer } from "./containers";
import { NewsletterSignup } from "@/features/contact/newsletter-signup";
import { publicSocialLinks } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="border-border bg-card/60 border-t">
      <PageContainer className="grid gap-10 py-10 lg:grid-cols-[1fr_1fr_auto] lg:items-start">
        <div className="max-w-sm">
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="bg-brand-forest text-primary-foreground flex size-9 items-center justify-center rounded-full">
              <Sprout aria-hidden="true" size={18} />
            </span>
            <span className="font-display text-xl">CaterPro</span>
          </Link>
          <p className="text-muted-foreground mt-3 max-w-md text-sm leading-6">
            Thoughtful catering for gatherings worth remembering.
          </p>
          {publicSocialLinks.length > 0 && (
            <nav aria-label="Social media" className="mt-5 flex gap-2">
              {publicSocialLinks.map(({ label, url }) => {
                return (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`CaterPro on ${label}`}
                    className="border-border text-muted-foreground hover:bg-muted hover:text-foreground inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-xs transition-colors"
                  >
                    {label} <ArrowUpRight aria-hidden="true" size={13} />
                  </a>
                );
              })}
            </nav>
          )}
        </div>
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap gap-x-6 gap-y-3 lg:pt-1"
        >
          <div className="grid content-start gap-3">
            <Link
              className="text-muted-foreground hover:text-foreground text-sm transition-colors"
              href="/packages"
            >
              Catering services
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground text-sm transition-colors"
              href="/about"
            >
              About us
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground text-sm transition-colors"
              href="/contact"
            >
              Contact
            </Link>
            <Link
              className="text-muted-foreground hover:text-foreground text-sm transition-colors"
              href="/login"
            >
              Login
            </Link>
          </div>
          <Link
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
            href="/register"
          >
            Register <ArrowUpRight aria-hidden="true" size={14} />
          </Link>
        </nav>
        <div className="max-w-sm">
          <NewsletterSignup />
        </div>
        <p className="text-muted-foreground border-border border-t pt-5 text-xs lg:col-span-3">
          © 2026 CaterPro. Made for meaningful gatherings.
        </p>
      </PageContainer>
    </footer>
  );
}
