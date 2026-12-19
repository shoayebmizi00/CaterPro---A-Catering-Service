"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Sprout,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

const navigationLinks = [
  { href: "/", label: "Home" },
  { href: "/packages", label: "Catering Services" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

function initials(name: string | undefined) {
  return (
    name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "CP"
  );
}

export function AuthNavbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const dashboardHref = session
    ? session.user.role === "customer"
      ? "/dashboard/customer"
      : session.user.role === "manager"
        ? "/dashboard/manager"
        : "/dashboard/admin"
    : null;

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

  function renderNavigationLinks(mobile = false) {
    return navigationLinks.map(({ href, label }) => {
      const active =
        pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          onClick={mobile ? () => setIsMenuOpen(false) : undefined}
          className={cn(
            mobile
              ? "hover:bg-muted rounded-xl px-3 py-3 text-sm transition-colors"
              : "text-muted-foreground hover:text-foreground text-sm transition-colors",
            active && "text-brand-forest font-medium",
          )}
        >
          {label}
        </Link>
      );
    });
  }

  function accountMenu() {
    if (!session) return null;

    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Open account menu for ${session.user.name}`}
          className="focus-visible:ring-ring rounded-full outline-none focus-visible:ring-3"
        >
          <Avatar size="default">
            {session.user.image && (
              <AvatarImage
                src={session.user.image}
                alt=""
                referrerPolicy="no-referrer"
              />
            )}
            <AvatarFallback>{initials(session.user.name)}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-60">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <span className="block truncate">{session.user.name}</span>
              <span className="text-muted-foreground block truncate text-xs font-normal">
                {session.user.email}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuItem render={<Link href={dashboardHref ?? "/"} />}>
              <LayoutDashboard aria-hidden="true" />
              Dashboard
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={isSigningOut} onClick={signOut}>
            <LogOut aria-hidden="true" />
            {isSigningOut ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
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

        <div className="hidden items-center gap-6 lg:flex">
          {renderNavigationLinks()}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {isPending ? (
            <span className="text-muted-foreground px-2 text-sm" role="status">
              Checking session…
            </span>
          ) : session ? (
            <>
              <span className="text-muted-foreground max-w-36 truncate px-2 text-sm">
                {session.user.name}
              </span>
              <Link
                className={buttonVariants({ variant: "outline", size: "sm" })}
                href={dashboardHref ?? "/"}
              >
                Dashboard
              </Link>
              {accountMenu()}
            </>
          ) : (
            <>
              <Link
                className={buttonVariants({ variant: "ghost", size: "sm" })}
                href="/login"
              >
                Login
              </Link>
              <Link className={buttonVariants({ size: "sm" })} href="/register">
                Register
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {!isPending && session && accountMenu()}
          {!isPending && !session && (
            <Link
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              href="/login"
            >
              Login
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
                {renderNavigationLinks(true)}
                {isPending ? (
                  <p
                    className="text-muted-foreground px-3 py-3 text-sm"
                    role="status"
                  >
                    Checking session…
                  </p>
                ) : session ? (
                  <>
                    {dashboardHref && (
                      <Link
                        className={cn(
                          buttonVariants({ variant: "outline" }),
                          "mt-2 w-full",
                        )}
                        href={dashboardHref}
                        onClick={() => setIsMenuOpen(false)}
                      >
                        Open dashboard
                      </Link>
                    )}
                    <Button
                      className="w-full"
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
                    Register
                  </Link>
                )}
              </nav>
              <div className="text-muted-foreground mt-7 border-t pt-5 text-xs">
                <Link
                  href="/design-system"
                  className="inline-flex items-center gap-1"
                  onClick={() => setIsMenuOpen(false)}
                >
                  Design guide <ArrowUpRight aria-hidden="true" size={13} />
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
