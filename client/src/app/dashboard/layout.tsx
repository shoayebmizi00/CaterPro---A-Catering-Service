"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ApiRequestError, apiRequest } from "@/lib/api-client";
import { DashboardContainer } from "@/components/layout/containers";
import { authClient } from "@/lib/auth-client";
import { CustomerDashboardShell } from "@/features/customer-dashboard/customer-dashboard-shell";
import { ManagerDashboardShell } from "@/features/manager-dashboard/manager-dashboard-shell";
import { AdminDashboardShell } from "@/features/admin-dashboard/admin-dashboard-shell";

interface CurrentUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  phone?: string | null;
  role: "admin" | "manager" | "customer";
  status: "active" | "inactive";
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const sessionUserId = session?.user.id;
  const [result, setResult] = useState<{
    sessionUserId: string;
    user?: CurrentUser;
    errorMessage?: string;
  } | null>(null);

  useEffect(() => {
    if (isPending) return;
    if (!sessionUserId) {
      router.replace("/login");
      return;
    }

    let active = true;
    apiRequest<CurrentUser>("/auth/me")
      .then((currentUser) => {
        if (active) setResult({ sessionUserId, user: currentUser });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (
          error instanceof ApiRequestError &&
          (error.status === 401 || error.status === 403)
        ) {
          setResult({
            sessionUserId,
            errorMessage:
              "Your account cannot access this dashboard. Sign out and contact support if this is unexpected.",
          });
          return;
        }
        setResult({
          sessionUserId,
          errorMessage:
            "We could not verify your account. Check your connection and try again.",
        });
      });

    return () => {
      active = false;
    };
  }, [isPending, router, sessionUserId]);

  const currentResult = result?.sessionUserId === sessionUserId ? result : null;

  useEffect(() => {
    if (pathname === "/dashboard" && currentResult?.user?.role === "customer") {
      router.replace("/dashboard/customer");
    } else if (
      pathname === "/dashboard" &&
      currentResult?.user?.role === "manager"
    ) {
      router.replace("/dashboard/manager");
    } else if (
      pathname === "/dashboard" &&
      currentResult?.user?.role === "admin"
    ) {
      router.replace("/dashboard/admin");
    }
  }, [currentResult, pathname, router]);

  if (isPending || !sessionUserId || !currentResult) {
    return (
      <DashboardContainer className="text-muted-foreground flex flex-1 items-center justify-center">
        <p role="status">Verifying your session…</p>
      </DashboardContainer>
    );
  }

  if (currentResult.errorMessage) {
    return (
      <DashboardContainer className="flex flex-1 items-center justify-center">
        <section className="border-border w-full max-w-lg rounded-xl border p-6">
          <h1 className="text-xl font-semibold">Dashboard unavailable</h1>
          <p className="text-muted-foreground mt-2 text-sm" role="alert">
            {currentResult.errorMessage}
          </p>
        </section>
      </DashboardContainer>
    );
  }

  if (!currentResult.user) return null;

  if (
    pathname.startsWith("/dashboard/admin") &&
    currentResult.user.role !== "admin"
  ) {
    return (
      <DashboardContainer className="flex flex-1 items-center justify-center">
        <section className="border-border w-full max-w-lg rounded-xl border p-6">
          <h1 className="text-xl font-semibold">
            Administrator access required
          </h1>
          <p
            className="text-muted-foreground mt-2 text-sm leading-6"
            role="alert"
          >
            Platform administration is available only to authorized Admin
            accounts.
          </p>
        </section>
      </DashboardContainer>
    );
  }

  if (
    pathname.startsWith("/dashboard/manager") &&
    currentResult.user.role !== "manager"
  ) {
    return (
      <DashboardContainer className="flex flex-1 items-center justify-center">
        <section className="border-border w-full max-w-lg rounded-xl border p-6">
          <h1 className="text-xl font-semibold">Manager access required</h1>
          <p
            className="text-muted-foreground mt-2 text-sm leading-6"
            role="alert"
          >
            Package management is available only to active Catering Managers.
          </p>
        </section>
      </DashboardContainer>
    );
  }

  if (currentResult.user.role === "customer") {
    return (
      <CustomerDashboardShell
        user={{
          name: currentResult.user.name,
          email: currentResult.user.email,
          image: currentResult.user.image,
        }}
      >
        {children}
      </CustomerDashboardShell>
    );
  }

  if (pathname.startsWith("/dashboard/customer")) {
    return (
      <DashboardContainer className="flex flex-1 items-center justify-center">
        <section className="border-border w-full max-w-lg rounded-xl border p-6">
          <h1 className="text-xl font-semibold">Customer access required</h1>
          <p
            className="text-muted-foreground mt-2 text-sm leading-6"
            role="alert"
          >
            Customer booking history is available only to the Customer who
            submitted each request.
          </p>
        </section>
      </DashboardContainer>
    );
  }

  if (currentResult.user.role === "manager") {
    return (
      <ManagerDashboardShell
        user={{
          name: currentResult.user.name,
          email: currentResult.user.email,
          image: currentResult.user.image,
        }}
      >
        {children}
      </ManagerDashboardShell>
    );
  }

  if (currentResult.user.role === "admin") {
    return (
      <AdminDashboardShell
        user={{
          name: currentResult.user.name,
          email: currentResult.user.email,
          image: currentResult.user.image,
        }}
      >
        {children}
      </AdminDashboardShell>
    );
  }

  return (
    <DashboardContainer className="flex-1">
      <div className="border-border flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div>
          <p className="text-muted-foreground text-sm">CaterPro workspace</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Welcome, {currentResult.user.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs font-medium capitalize">
            {currentResult.user.role}
          </span>
        </div>
      </div>
      <div className="py-8">{children}</div>
    </DashboardContainer>
  );
}
