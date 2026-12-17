import Link from "next/link";
import { ArrowUpRight, Sprout } from "lucide-react";
import { PageContainer } from "./containers";

export function SiteFooter() {
  return (
    <footer className="border-border bg-card/60 border-t">
      <PageContainer className="grid gap-8 py-10 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="bg-brand-forest text-primary-foreground flex size-9 items-center justify-center rounded-full">
              <Sprout aria-hidden="true" size={18} />
            </span>
            <span className="font-display text-xl">CaterPro</span>
          </Link>
          <p className="text-muted-foreground mt-3 max-w-md text-sm leading-6">
            Thoughtful catering for gatherings worth remembering.
          </p>
        </div>
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap gap-x-6 gap-y-3"
        >
          <Link
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
            href="/login"
          >
            Sign in
          </Link>
          <Link
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
            href="/register"
          >
            Create an account
          </Link>
          <Link
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
            href="/design-system"
          >
            Design guide <ArrowUpRight aria-hidden="true" size={14} />
          </Link>
        </nav>
        <p className="text-muted-foreground text-xs sm:col-span-2">
          © 2026 CaterPro. Made for meaningful gatherings.
        </p>
      </PageContainer>
    </footer>
  );
}
