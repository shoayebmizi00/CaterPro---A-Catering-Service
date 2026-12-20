"use client";

import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { MessageCircle, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const CaterProAssistant = dynamic(
  () =>
    import("./caterpro-assistant").then((module) => module.CaterProAssistant),
  {
    loading: () => (
      <p
        className="text-muted-foreground py-8 text-center text-sm"
        role="status"
      >
        Loading assistant…
      </p>
    ),
  },
);

export function PublicAssistantLauncher() {
  const [open, setOpen] = useState(false);
  const { data: session, isPending } = authClient.useSession();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="bg-brand-gold text-primary-foreground shadow-lifted hover:bg-brand-gold/90 focus-visible:ring-ring fixed right-5 bottom-5 z-40 inline-flex size-14 items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:ring-3"
        aria-label="Open CaterPro Assistant"
        title="Ask CaterPro Assistant"
      >
        <MessageCircle aria-hidden="true" size={23} />
      </SheetTrigger>
      <SheetContent
        side="right"
        className="gap-3 p-4 sm:p-6"
        style={{ width: "min(52rem, calc(100vw - 1rem))" }}
      >
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Sparkles
              aria-hidden="true"
              className="text-brand-gold"
              size={19}
            />
            CaterPro Assistant
          </SheetTitle>
          <SheetDescription>
            Get package ideas based on real CaterPro menus and prices.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {isPending ? (
            <p
              className="text-muted-foreground py-8 text-center text-sm"
              role="status"
            >
              Checking your account…
            </p>
          ) : open && session?.user.role === "customer" ? (
            <CaterProAssistant />
          ) : session?.user.role === "customer" ? null : session ? (
            <div className="border-border bg-card rounded-2xl border p-6">
              <p className="text-sm leading-6" role="status">
                CaterPro Assistant is available to Customer accounts. Sign in
                with a Customer account to get package recommendations.
              </p>
            </div>
          ) : (
            <div className="border-border bg-card rounded-2xl border p-6">
              <p className="text-sm leading-6">
                Sign in to your Customer account to compare published packages
                and get recommendations for your event.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/login?callbackURL=%2Fdashboard%2Fcustomer%2Fassistant"
                  className={cn(buttonVariants(), "min-h-11")}
                  onClick={() => setOpen(false)}
                >
                  Sign in
                </Link>
                <Link
                  href="/register?callbackURL=%2Fdashboard%2Fcustomer%2Fassistant"
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "min-h-11",
                  )}
                  onClick={() => setOpen(false)}
                >
                  Create account
                </Link>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
