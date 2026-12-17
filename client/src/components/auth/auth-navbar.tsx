"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Menu, Sprout } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { authClient } from "@/lib/auth-client";

export function AuthNavbar() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  async function signOut() {
    setIsSigningOut(true);
    try {
      const { error } = await authClient.signOut();
      if (error) {
        toast.error("Unable to sign out. Please try again.");
        return;
      }

      setIsMenuOpen(false);
      router.replace("/");
      router.refresh();
    } catch {
      toast.error("Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className="border-border/80 bg-background/90 sticky top-0 z-40 border-b backdrop-blur-xl">
      <nav
        aria-label="Main navigation"
        className="max-w-content mx-auto flex min-h-18 w-full items-center justify-between gap-5 px-5 sm:px-8"
      >
        <Link href="/" className="group flex items-center gap-3">
          <span className="bg-brand-forest text-primary-foreground flex size-10 items-center justify-center rounded-full transition-transform duration-200 group-hover:rotate-[-7deg]">
            <Sprout aria-hidden="true" size={20} />
          </span>
          <span>
            <span className="font-display block text-xl leading-none tracking-tight">
              CaterPro
            </span>
            <span className="text-muted-foreground mt-1 hidden text-[10px] tracking-[0.16em] uppercase sm:block">
              Gather beautifully
            </span>
          </span>
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          <Link
            href="/#our-approach"
            className="text-muted-foreground hover:text-foreground text-sm transition-colors"
          >
            Our approach
          </Link>
          <Link
            href="/design-system"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
          >
            Design guide <ArrowUpRight aria-hidden="true" size={13} />
          </Link>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {isPending ? (
            <span className="text-muted-foreground text-sm" role="status">
              Checking session…
            </span>
          ) : session ? (
            <>
              <span className="text-muted-foreground max-w-36 truncate px-2 text-sm">
                {session.user.name}
              </span>
              <Link
                className={buttonVariants({ variant: "outline", size: "sm" })}
                href="/dashboard"
              >
                Workspace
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
                className={buttonVariants({ variant: "ghost", size: "sm" })}
                href="/login"
              >
                Sign in
              </Link>
              <Link className={buttonVariants({ size: "sm" })} href="/register">
                Create an account
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {!isPending && !session && (
            <Link
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              href="/login"
            >
              Sign in
            </Link>
          )}
          <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
            <SheetTrigger
              aria-label="Open navigation"
              className={cn(
                buttonVariants({ variant: "outline", size: "icon" }),
              )}
            >
              <Menu aria-hidden="true" size={18} />
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>Explore CaterPro</SheetTitle>
                <SheetDescription>
                  A more considered way to bring people together.
                </SheetDescription>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="grid gap-2">
                <Link
                  className="hover:bg-muted rounded-xl px-3 py-3 text-sm transition-colors"
                  href="/#our-approach"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Our approach
                </Link>
                <Link
                  className="hover:bg-muted rounded-xl px-3 py-3 text-sm transition-colors"
                  href="/design-system"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Design guide
                </Link>
                {session ? (
                  <>
                    <Link
                      className="hover:bg-muted rounded-xl px-3 py-3 text-sm transition-colors"
                      href="/dashboard"
                      onClick={() => setIsMenuOpen(false)}
                    >
                      Workspace
                    </Link>
                    <Button
                      className="mt-2 w-full"
                      disabled={isSigningOut}
                      onClick={signOut}
                      type="button"
                      variant="outline"
                    >
                      {isSigningOut ? "Signing out…" : "Sign out"}
                    </Button>
                  </>
                ) : (
                  <Link
                    className={cn(buttonVariants(), "mt-2 w-full")}
                    href="/register"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Create an account
                  </Link>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
