"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  CreditCard,
  Menu,
  Package,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/layout/brand-logo";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { DashboardProfileMenu } from "@/components/dashboard/dashboard-profile-menu";
import {
  DashboardSidebarAccount,
  DashboardSidebarSignOut,
} from "@/components/dashboard/dashboard-sidebar-account";
import { NotificationBell } from "@/features/notifications/notification-bell";
import { ThemeToggle } from "@/components/theme/theme-toggle";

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
    href: "/dashboard/manager/profile",
    label: "Business Profile",
    icon: Store,
  },
];

interface DashboardUser {
  name: string;
  email: string;
  image?: string | null;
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
  if (
    pathname.startsWith("/dashboard/manager/profile") ||
    pathname.startsWith("/dashboard/manager/business-profile")
  ) {
    return {
      label: "Business Profile",
      href: "/dashboard/manager/profile",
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const section = currentSection(pathname);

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
        <aside className="border-border bg-card hidden min-h-[calc(100vh-8rem)] flex-col rounded-2xl border p-4 lg:flex">
          <Link href="/" className="mb-3 flex items-center gap-2.5 px-2 py-1.5">
            <BrandLogo alt="" sizes="40px" className="size-10" />
            <span className="font-display text-2xl tracking-tight">
              CaterPro
            </span>
          </Link>
          <DashboardSidebarAccount user={user} roleLabel="Catering Manager" />
          <div className="px-3 py-3">
            <p className="font-display text-xl">Business workspace</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Events, packages, and revenue
            </p>
          </div>
          <nav aria-label="Manager dashboard" className="mt-4 space-y-1">
            {navLinks()}
          </nav>
          <div className="mt-auto">
            <div className="border-border mt-6 border-t px-3 pt-5">
              <Link
                href="/packages"
                className="text-brand-forest text-sm font-medium underline-offset-4 hover:underline"
              >
                Preview public packages
              </Link>
            </div>
            <DashboardSidebarSignOut />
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
                    <SheetTitle className="flex items-center gap-3">
                      <BrandLogo alt="" sizes="36px" className="size-9" />
                      CaterPro business
                    </SheetTitle>
                    <SheetDescription>Your manager dashboard</SheetDescription>
                  </SheetHeader>
                  <DashboardSidebarAccount
                    user={user}
                    roleLabel="Catering Manager"
                  />
                  <nav
                    aria-label="Mobile manager dashboard"
                    className="flex-1 space-y-1 overflow-y-auto"
                  >
                    {navLinks(true)}
                  </nav>
                  <DashboardSidebarSignOut />
                </SheetContent>
              </Sheet>
              <BrandLogo alt="" sizes="36px" className="size-9 lg:hidden" />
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
              <ThemeToggle />
              <DashboardProfileMenu
                user={user}
                profileHref="/dashboard/manager/profile"
                profileLabel="Account and business profile"
              />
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
