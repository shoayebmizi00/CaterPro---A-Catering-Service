"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { buttonVariants } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { fetchCurrentBookingUser } from "./api";

export function CustomerBookingCta({ packageId }: { packageId: string }) {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const userQuery = useQuery({
    queryKey: ["booking-current-user", session?.user.id],
    queryFn: ({ signal }) => fetchCurrentBookingUser(signal),
    enabled: Boolean(session?.user.id),
  });

  if (sessionPending) {
    return (
      <p className="text-muted-foreground flex min-h-12 items-center text-xs">
        Checking sign-in status…
      </p>
    );
  }

  if (!session) {
    const bookingPath = `/bookings/new?packageId=${encodeURIComponent(packageId)}`;
    return (
      <Link
        href={`/login?callbackURL=${encodeURIComponent(bookingPath)}`}
        className={cn(buttonVariants({ size: "lg", variant: "secondary" }))}
      >
        Sign in to book
      </Link>
    );
  }

  if (userQuery.isPending) {
    return (
      <p className="text-muted-foreground flex min-h-12 items-center text-xs">
        Verifying customer access…
      </p>
    );
  }

  if (userQuery.isError) {
    return (
      <p className="text-brand-burgundy flex min-h-12 items-center text-xs">
        We could not verify your account. Please refresh and try again.
      </p>
    );
  }

  if (
    userQuery.data.role !== "customer" ||
    userQuery.data.status !== "active"
  ) {
    return null;
  }

  return (
    <Link
      href={`/bookings/new?packageId=${encodeURIComponent(packageId)}`}
      className={cn(buttonVariants({ size: "lg" }))}
    >
      Book this package
    </Link>
  );
}
