"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Sprout,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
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
import { ThemeToggle } from "@/components/theme/theme-toggle";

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

function roleLabel(role: string | null | undefined) {
  if (role === "admin") return "Administrator";
  if (role === "manager") return "Catering manager";
  return "Customer";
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
              ? "hover:bg-muted text-foreground/85 flex items-center justify-between rounded-xl px-3 py-3 text-sm transition-colors"
              : "text-muted-foreground hover:text-foreground after:bg-brand-terracotta relative py-1 text-sm transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:transition-transform after:duration-300 hover:after:scale-x-100",
            active &&
              (mobile
                ? "bg-brand-forest-soft text-brand-forest font-semibold"
                : "text-foreground font-medium after:scale-x-100"),
          )}
        >
          {label}
          {mobile && active && (
            <span
              aria-hidden="true"
              className="bg-brand-terracotta size-1.5 rounded-full"
            />
          )}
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
          className="focus-visible:ring-ring hover:border-brand-gold/50 hover:bg-card data-popup-open:border-brand-gold/50 data-popup-open:bg-card flex min-h-11 items-center gap-2 rounded-full border border-transparent px-1.5 py-1 transition-colors outline-none focus-visible:ring-3 sm:pl-3.5"
        >
          <span className="hidden max-w-36 text-right sm:block">
            <span className="block truncate text-sm leading-4 font-medium">
              {session.user.name}
            </span>
            <span className="text-muted-foreground mt-1 block truncate text-[11px] leading-3">
              {roleLabel(session.user.role)}
            </span>
          </span>
          <Avatar size="default">
            {session.user.image && (
              <AvatarImage
                src={session.user.image}
                alt=""
                referrerPolicy="no-referrer"
              />
            )}
            <AvatarFallback className="bg-brand-forest-soft text-brand-forest text-xs font-semibold">
              {initials(session.user.name)}
            </AvatarFallback>
          </Avatar>
          <ChevronDown
            aria-hidden="true"
            className="text-muted-foreground"
            size={15}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72 min-w-72 p-2.5">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="p-1">
              <span className="bg-muted/60 border-border/70 flex items-center gap-3 rounded-xl border p-3">
                <Avatar size="lg">
                  {session.user.image && (
                    <AvatarImage
                      src={session.user.image}
                      alt=""
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <AvatarFallback className="bg-brand-forest text-primary-foreground font-display text-base">
                    {initials(session.user.name)}
                  </AvatarFallback>
                </Avatar>
                <span className="min-w-0">
                  <span className="font-display text-foreground block truncate text-lg leading-tight">
                    {session.user.name}
                  </span>
                  <span className="text-muted-foreground mt-0.5 block truncate text-xs font-normal">
                    {session.user.email}
                  </span>
                </span>
              </span>
              <span className="bg-brand-forest-soft text-brand-forest mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-[0.04em]">
                <span
                  aria-hidden="true"
                  className="bg-brand-terracotta size-1.5 rounded-full"
                />
                {roleLabel(session.user.role)}
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            render={<Link href={dashboardHref ?? "/"} />}
            className="py-2.5"
          >
            <LayoutDashboard aria-hidden="true" className="text-brand-forest" />
            <span className="flex-1">Dashboard</span>
            <ArrowUpRight
              aria-hidden="true"
              className="text-muted-foreground size-3.5!"
            />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={isSigningOut}
            onClick={() => void signOut()}
            variant="destructive"
            className="py-2.5"
          >
            <LogOut aria-hidden="true" />
            {isSigningOut ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <header className="border-border/70 bg-background/80 supports-[backdrop-filter]:bg-background/70 sticky top-0 z-40 border-b backdrop-blur-xl">
      <nav
        aria-label="Main navigation"
        className="max-w-content mx-auto flex min-h-18 w-full items-center justify-between gap-5 px-5 sm:px-8"
      >
        <Link href="/" className="group flex items-center gap-3">
          <span className="bg-brand-forest text-primary-foreground ring-brand-gold/40 ring-offset-background flex size-10 items-center justify-center rounded-full ring-1 ring-offset-2 transition-transform duration-300 group-hover:rotate-[-7deg]">
            <Sprout aria-hidden="true" size={20} />
          </span>
          <span>
            <span className="font-display block text-xl leading-none tracking-tight">
              CaterPro
            </span>
            <span className="text-muted-foreground mt-1 hidden text-[10px] tracking-[0.18em] uppercase sm:block">
              Gather beautifully
            </span>
          </span>
        </Link>

        <div className="hidden items-center gap-7 lg:flex">
          {renderNavigationLinks()}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {isPending ? (
            <span className="text-muted-foreground px-2 text-sm" role="status">
              Checking session…
            </span>
          ) : session ? (
            <>
              <ThemeToggle />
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
              <ThemeToggle />
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {!isPending && !session && (
            <Link
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              href="/login"
            >
              Login
            </Link>
          )}
          <ThemeToggle />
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
                <div className="flex items-center gap-3">
                  <span className="bg-brand-forest text-primary-foreground flex size-10 items-center justify-center rounded-full">
                    <Sprout aria-hidden="true" size={19} />
                  </span>
                  <SheetTitle className="font-display text-2xl">
                    Explore CaterPro
                  </SheetTitle>
                </div>
                <SheetDescription>
                  A more considered way to bring people together.
                </SheetDescription>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="grid gap-1.5">
                {renderNavigationLinks(true)}
                {isPending ? (
                  <p
                    className="text-muted-foreground px-3 py-3 text-sm"
                    role="status"
                  >
                    Checking session…
                  </p>
                ) : session ? (
                  <p className="text-muted-foreground px-3 py-3 text-sm">
                    Dashboard and account options are in your profile menu.
                  </p>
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
          {!isPending && session && accountMenu()}
        </div>
      </nav>
    </header>
  );
}
