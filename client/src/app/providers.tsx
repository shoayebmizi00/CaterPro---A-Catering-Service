"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { AuthNavbar } from "@/components/auth/auth-navbar";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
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
        <Toaster position="top-right" />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
