import { Suspense, type ReactNode } from "react";
import { AuthNavbar } from "@/components/auth/auth-navbar";
import { SiteFooter } from "@/components/layout/site-footer";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense
        fallback={
          <header className="border-border bg-background/95 border-b">
            <nav
              aria-label="Main navigation"
              className="max-w-content mx-auto flex min-h-18 w-full items-center justify-between gap-4 px-5 sm:px-8"
            >
              <span className="font-display text-xl">CaterPro</span>
              <span className="text-muted-foreground text-sm" role="status">
                Checking session…
              </span>
            </nav>
          </header>
        }
      >
        <AuthNavbar />
      </Suspense>
      {children}
      <SiteFooter />
    </>
  );
}
