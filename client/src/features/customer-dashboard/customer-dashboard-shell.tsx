"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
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
import { NotificationBell } from "@/features/notifications/notification-bell";

const navigation = [
  { href: "/dashboard/customer", label: "Overview", icon: LayoutDashboard },
  {
    href: "/dashboard/customer/assistant",
    label: "CaterPro Assistant",
    icon: Sparkles,
  },
  { href: "/packages", label: "Explore Packages", icon: Search },
  {
    href: "/dashboard/customer/bookings",
    label: "My Bookings",
    icon: CalendarDays,
  },
  {
    href: "/dashboard/customer/payments",
    label: "Payment History",
    icon: CreditCard,
  },
  {
    href: "/dashboard/customer/notifications",
    label: "Notifications",
    icon: Bell,
  },
  {
    href: "/dashboard/customer/profile",
    label: "My Profile",
    icon: UserRound,
  },
];

interface DashboardUser {
  name: string;
  email: string;
  image?: string | null;
}

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "CP"
  );
}

function currentSection(pathname: string) {
  if (pathname.startsWith("/dashboard/customer/assistant")) {
    return {
      label: "CaterPro Assistant",
      href: "/dashboard/customer/assistant",
    };
  }
  if (pathname.startsWith("/dashboard/customer/bookings")) {
    return { label: "My Bookings", href: "/dashboard/customer/bookings" };
  }
  if (pathname.startsWith("/dashboard/customer/payments")) {
    return { label: "Payment History", href: "/dashboard/customer/payments" };
  }
  if (pathname.startsWith("/dashboard/customer/notifications")) {
    return {
      label: "Notifications",
      href: "/dashboard/customer/notifications",
    };
  }
  if (pathname.startsWith("/dashboard/customer/profile")) {
    return { label: "My Profile", href: "/dashboard/customer/profile" };
  }
  if (pathname.startsWith("/packages")) {
    return { label: "Explore Packages", href: "/packages" };
  }
  return { label: "Overview", href: "/dashboard/customer" };
}

export function CustomerDashboardShell({
  user,
  children,
}: {
  user: DashboardUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const section = currentSection(pathname);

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

  function navLinks(mobile = false) {
    return navigation.map(({ href, label, icon: Icon }) => {
      const active =
        pathname === href ||
        (href !== "/dashboard/customer" && pathname.startsWith(`${href}/`));
      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          onClick={mobile ? () => setMobileNavOpen(false) : undefined}
          className={cn(
            "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
            active
              ? "bg-brand-forest text-primary-foreground font-medium"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <Icon aria-hidden="true" size={17} />
          {label}
        </Link>
      );
    });
  }

  return (
    <div className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-5 sm:px-7 lg:px-8 lg:py-8">
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] xl:gap-9">
        <aside className="border-border bg-card hidden rounded-2xl border p-4 lg:block">
          <div className="px-3 py-3">
            <p className="font-display text-xl">Your workspace</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Events, payments, and account
            </p>
          </div>
          <nav aria-label="Customer dashboard" className="mt-4 space-y-1">
            {navLinks()}
          </nav>
          <div className="border-border mt-6 border-t px-3 pt-5">
            <Link
              href="/packages"
              className="text-brand-forest text-sm font-medium underline-offset-4 hover:underline"
            >
              Find a catering partner
            </Link>
          </div>
        </aside>

        <main id="main-content" className="min-w-0">
          <header className="border-border bg-card mb-6 flex min-h-16 items-center justify-between gap-3 rounded-2xl border px-3 py-2.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
                <SheetTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon"
                      className="lg:hidden"
                      aria-label="Open dashboard navigation"
                    />
                  }
                >
                  <Menu aria-hidden="true" />
                </SheetTrigger>
                <SheetContent side="left" className="gap-5">
                  <SheetHeader>
                    <SheetTitle>CaterPro</SheetTitle>
                    <SheetDescription>Your customer dashboard</SheetDescription>
                  </SheetHeader>
                  <nav
                    aria-label="Mobile customer dashboard"
                    className="space-y-1"
                  >
                    {navLinks(true)}
                  </nav>
                </SheetContent>
              </Sheet>
              <div className="min-w-0">
                <p className="text-muted-foreground hidden text-xs sm:block">
                  Customer dashboard
                </p>
                <h1 className="truncate text-sm font-semibold sm:mt-0.5 sm:text-base">
                  {section.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <NotificationBell audience="customer" />
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`Open profile menu for ${user.name}`}
                  className="focus-visible:ring-ring flex min-h-11 items-center gap-2 rounded-full outline-none focus-visible:ring-3"
                >
                  <span className="hidden max-w-36 truncate text-right text-sm sm:block">
                    {user.name}
                  </span>
                  <Avatar>
                    {user.image && (
                      <AvatarImage
                        src={user.image}
                        alt=""
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <AvatarFallback>{initials(user.name)}</AvatarFallback>
                  </Avatar>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-56">
                  <DropdownMenuLabel>
                    <span className="block truncate">{user.name}</span>
                    <span className="text-muted-foreground block truncate text-xs font-normal">
                      {user.email}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    render={<Link href="/dashboard/customer/profile" />}
                  >
                    <UserRound aria-hidden="true" />
                    My profile
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={isSigningOut}
                    onClick={signOut}
                    variant="destructive"
                  >
                    <LogOut aria-hidden="true" />
                    {isSigningOut ? "Signing out…" : "Sign out"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <nav aria-label="Breadcrumb" className="mb-6 text-sm">
            <ol className="text-muted-foreground flex items-center gap-2">
              <li>
                <Link
                  href="/dashboard/customer"
                  className="hover:text-foreground"
                >
                  Customer
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-foreground">
                {section.label}
              </li>
            </ol>
          </nav>
          {children}
        </main>
      </div>
    </div>
  );
}
