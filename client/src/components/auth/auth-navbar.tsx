"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function AuthNavbar() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    setIsSigningOut(true);
    try {
      const { error } = await authClient.signOut();
      if (error) {
        toast.error("Unable to sign out. Please try again.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      toast.error("Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className="border-border bg-background/95 border-b">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8"
      >
        <Link
          href="/"
          className="text-foreground text-lg font-semibold tracking-tight"
        >
          CaterPro
        </Link>
        <div className="flex items-center gap-2">
          {isPending ? (
            <span className="text-muted-foreground text-sm" role="status">
              Checking session…
            </span>
          ) : session ? (
            <>
              <span className="text-muted-foreground hidden max-w-48 truncate text-sm sm:inline">
                {session.user.name}
              </span>
              <Link
                className={buttonVariants({ size: "sm", variant: "outline" })}
                href="/dashboard"
              >
                Dashboard
              </Link>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isSigningOut}
                onClick={signOut}
              >
                {isSigningOut ? "Signing out…" : "Sign out"}
              </Button>
            </>
          ) : (
            <>
              <Link
                className={buttonVariants({ size: "sm", variant: "ghost" })}
                href="/login"
              >
                Sign in
              </Link>
              <Link className={buttonVariants({ size: "sm" })} href="/register">
                Create account
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
