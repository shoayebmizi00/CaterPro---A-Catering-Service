"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  CreditCard,
  LogOut,
  Menu,
  Package,
  Store,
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
  {
    href: "/dashboard/manager",
    label: "Overview",
    icon: ChartNoAxesCombined,
  },
  {
    href: "/dashboard/manager/packages",
    label: "My Packages",
    icon: Package,
  },
  {
    href: "/dashboard/manager/bookings",
    label: "Booking Requests",
    icon: ClipboardList,
  },
  {
    href: "/dashboard/manager/events",
    label: "Events",
    icon: CalendarDays,
  },
  {
    href: "/dashboard/manager/payments",
    label: "Payments & Revenue",
    icon: CreditCard,
  },
  {
    href: "/dashboard/manager/notifications",
    label: "Notifications",
    icon: Bell,
  },
  {
    href: "/dashboard/manager/business-profile",
    label: "Business Profile",
    icon: Store,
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
  if (pathname.startsWith("/dashboard/manager/packages")) {
    return { label: "My Packages", href: "/dashboard/manager/packages" };
  }
  if (pathname.startsWith("/dashboard/manager/bookings")) {
    return { label: "Booking Requests", href: "/dashboard/manager/bookings" };
  }
  if (pathname.startsWith("/dashboard/manager/events")) {
    return { label: "Events", href: "/dashboard/manager/events" };
  }
  if (pathname.startsWith("/dashboard/manager/payments")) {
    return {
      label: "Payments & Revenue",
      href: "/dashboard/manager/payments",
    };
  }
  if (pathname.startsWith("/dashboard/manager/notifications")) {
    return {
      label: "Notifications",
      href: "/dashboard/manager/notifications",
    };
  }
  if (pathname.startsWith("/dashboard/manager/business-profile")) {
    return {
      label: "Business Profile",
      href: "/dashboard/manager/business-profile",
    };
  }
  return { label: "Overview", href: "/dashboard/manager" };
}

export function ManagerDashboardShell({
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
        (href !== "/dashboard/manager" && pathname.startsWith(`${href}/`));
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
            <p className="font-display text-xl">Business workspace</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Events, packages, and revenue
            </p>
          </div>
          <nav aria-label="Manager dashboard" className="mt-4 space-y-1">
            {navLinks()}
          </nav>
          <div className="border-border mt-6 border-t px-3 pt-5">
            <Link
              href="/packages"
              className="text-brand-forest text-sm font-medium underline-offset-4 hover:underline"
            >
              Preview public packages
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
                    <SheetTitle>CaterPro business</SheetTitle>
                    <SheetDescription>Your manager dashboard</SheetDescription>
                  </SheetHeader>
                  <nav
                    aria-label="Mobile manager dashboard"
                    className="space-y-1"
                  >
                    {navLinks(true)}
                  </nav>
                </SheetContent>
              </Sheet>
              <div className="min-w-0">
                <p className="text-muted-foreground hidden text-xs sm:block">
                  Catering manager
                </p>
                <h1 className="truncate text-sm font-semibold sm:mt-0.5 sm:text-base">
                  {section.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <NotificationBell audience="manager" />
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
                    render={<Link href="/dashboard/manager/business-profile" />}
                  >
                    <UserRound aria-hidden="true" />
                    Account and business profile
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
                  href="/dashboard/manager"
                  className="hover:text-foreground"
                >
                  Business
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
