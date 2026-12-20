"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  Ban,
  CalendarDays,
  CalendarClock,
  ClipboardList,
  CircleCheck,
  Undo2,
  Wallet,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatBdt } from "@/features/bookings/api";
import { fetchCustomerOverview } from "./api";

const dateFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeZone: "Asia/Dhaka",
});

export function CustomerOverview() {
  const overviewQuery = useQuery({
    queryKey: ["customer-overview"],
    queryFn: ({ signal }) => fetchCustomerOverview(signal),
  });
  const overview = overviewQuery.data;

  return (
    <section>
      <SectionHeader
        eyebrow="Your CaterPro account"
        title="A clear view of every gathering"
        description="Track requests, stay close to event progress, and keep your catering plans in one place."
        action={
          <Link
            href="/dashboard/customer/packages"
            className={buttonVariants()}
          >
            Explore packages <ArrowUpRight aria-hidden="true" />
          </Link>
        }
      />

      {overviewQuery.isPending ? (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6"
          role="status"
          aria-label="Loading customer overview"
        >
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <Skeleton className="h-32 rounded-2xl" key={item} />
          ))}
        </div>
      ) : overviewQuery.isError || !overview ? (
        <ErrorState
          title="Overview could not be loaded"
          description={
            overviewQuery.error?.message ??
            "The customer overview was not available."
          }
          action={
            <Button
              variant="outline"
              onClick={() => void overviewQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
            <MetricCard
              label="Total bookings"
              value={String(overview.totalBookings)}
              icon={<ClipboardList aria-hidden="true" />}
              detail="Across all your event requests"
            />
            <MetricCard
              label="Pending requests"
              value={String(overview.pendingRequests)}
              icon={<CalendarClock aria-hidden="true" />}
              detail="Waiting for a partner response"
            />
            <MetricCard
              label="Confirmed bookings"
              value={String(overview.confirmedBookings)}
              icon={<CalendarDays aria-hidden="true" />}
              detail="Confirmed and in preparation"
            />
            <MetricCard
              label="Completed events"
              value={String(overview.completedEvents)}
              icon={<CircleCheck aria-hidden="true" />}
              detail="Catered and completed"
            />
            <MetricCard
              label="Cancelled"
              value={String(overview.cancelledBookings)}
              icon={<Ban aria-hidden="true" />}
              detail="Cancelled booking requests"
            />
            <MetricCard
              label="Total paid"
              value={formatBdt(overview.totalAmountPaid)}
              icon={<Wallet aria-hidden="true" />}
              detail="Net of refunds, verified only"
            />
          </div>

          <div className="border-border bg-card mt-4 rounded-2xl border p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
                  Payment breakdown
                </p>
                <p className="text-muted-foreground mt-1 text-sm">
                  Received money is net of refunds ·{" "}
                  {overview.paymentBreakdown.total} payment records
                </p>
              </div>
              <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
                <Undo2 aria-hidden="true" className="size-3.5" />
                Refunded {formatBdt(overview.totalAmountRefunded)}
              </span>
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <BreakdownStat
                label="Received"
                value={formatBdt(overview.paymentBreakdown.received.amount)}
                count={overview.paymentBreakdown.received.count}
              />
              <BreakdownStat
                label="Pending"
                value={formatBdt(overview.paymentBreakdown.pending.amount)}
                count={overview.paymentBreakdown.pending.count}
              />
              <BreakdownStat
                label="Failed"
                value={formatBdt(overview.paymentBreakdown.failed.amount)}
                count={overview.paymentBreakdown.failed.count}
              />
              <BreakdownStat
                label="Refunded"
                value={formatBdt(overview.paymentBreakdown.refunded.amount)}
                count={overview.paymentBreakdown.refunded.count}
              />
            </dl>
          </div>

          <section className="mt-10">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
                  Your activity
                </p>
                <h2 className="font-display mt-2 text-2xl">Recent bookings</h2>
              </div>
              <Link
                href="/dashboard/customer/bookings"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "text-brand-forest",
                )}
              >
                View all bookings
              </Link>
            </div>

            {overview.recentBookings.length === 0 ? (
              <EmptyState
                title="Your next event starts here"
                description="Once you submit a package request, its latest details and progress will appear here."
                action={
                  <Link
                    href="/dashboard/customer/packages"
                    className={buttonVariants()}
                  >
                    Explore catering packages
                  </Link>
                }
              />
            ) : (
              <div className="border-border bg-card overflow-hidden rounded-2xl border">
                <ul className="divide-border divide-y">
                  {overview.recentBookings.map((booking) => (
                    <li key={booking.id}>
                      <Link
                        href={`/dashboard/customer/bookings/${booking.id}`}
                        className="hover:bg-muted/40 focus-visible:bg-muted/40 grid min-h-20 gap-3 p-4 transition-colors outline-none sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-medium">
                              {booking.packageSnapshot.name}
                            </span>
                            <Badge
                              variant={
                                booking.bookingStatus === "Pending"
                                  ? "secondary"
                                  : booking.bookingStatus === "Rejected" ||
                                      booking.bookingStatus === "Cancelled"
                                    ? "destructive"
                                    : "default"
                              }
                            >
                              {booking.bookingStatus}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground mt-1 text-sm">
                            {booking.eventType} ·{" "}
                            {dateFormatter.format(new Date(booking.eventDate))}
                            {" · "}
                            {booking.guestCount} guests
                          </p>
                        </div>
                        <span className="text-sm font-semibold sm:text-right">
                          {formatBdt(booking.totalAmount)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

function MetricCard({
  label,
  value,
  icon,
  detail,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  detail: string;
}) {
  return (
    <article className="border-border bg-card rounded-2xl border p-5">
      <div className="flex items-start justify-between gap-4">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span className="bg-brand-forest-soft text-brand-forest flex size-9 items-center justify-center rounded-full">
          {icon}
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-muted-foreground mt-1 text-xs">{detail}</p>
    </article>
  );
}

function BreakdownStat({
  label,
  value,
  count,
}: {
  label: string;
  value: string;
  count: number;
}) {
  return (
    <div className="border-border rounded-xl border p-4">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tracking-tight">{value}</dd>
      <dd className="text-muted-foreground mt-0.5 text-xs">
        {count} {count === 1 ? "payment" : "payments"}
      </dd>
    </div>
  );
}
