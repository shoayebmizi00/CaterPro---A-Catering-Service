"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchManagerEvents, formatBdt } from "./api";

function formatEventDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ManagerEventsList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const eventsQuery = useQuery({
    queryKey: ["manager-events", page, status],
    queryFn: ({ signal }) => fetchManagerEvents({ page, status, signal }),
  });
  const events = eventsQuery.data?.data ?? [];
  const meta = eventsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;

  return (
    <section>
      <SectionHeader
        eyebrow="Event operations"
        title="Upcoming and completed events"
        description="Track confirmed bookings and progress each assigned event through its service stages."
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {typeof eventsQuery.data?.meta?.total === "number"
            ? eventsQuery.data.meta.total
            : 0}{" "}
          events
        </p>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Stage</span>
          <NativeSelect
            className="w-auto min-w-44"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
            aria-label="Filter events by stage"
          >
            <option value="all">All stages</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Preparation">Preparation</option>
            <option value="In Progress">In progress</option>
            <option value="Completed">Completed</option>
          </NativeSelect>
        </label>
      </div>

      {eventsQuery.isPending ? (
        <div className="space-y-3" role="status" aria-label="Loading events">
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-32 w-full rounded-2xl" key={item} />
          ))}
        </div>
      ) : eventsQuery.isError ? (
        <ErrorState
          title="Events could not be loaded"
          description={eventsQuery.error.message}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => void eventsQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : events.length === 0 ? (
        <EmptyState
          title="No confirmed events yet"
          description="Events appear here after you accept a Pending booking request."
          action={
            <Link
              href="/dashboard/manager/bookings"
              className={buttonVariants({ variant: "outline" })}
            >
              Review booking requests
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {events.map((booking) => (
              <article
                key={booking.id}
                className="border-border bg-card grid gap-4 rounded-2xl border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl">
                      {booking.packageSnapshot.name}
                    </h2>
                    <Badge>{booking.bookingStatus}</Badge>
                  </div>
                  <p className="text-muted-foreground mt-2 text-sm">
                    {booking.eventType} · {formatEventDate(booking.eventDate)}
                  </p>
                  <p className="mt-1 text-sm">
                    {booking.customer?.name ?? "Customer account unavailable"}
                    <span className="text-muted-foreground">
                      {" "}
                      · {booking.eventLocation.venueName},{" "}
                      {booking.eventLocation.city}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <p className="font-semibold">
                    {formatBdt(booking.totalAmount)}
                  </p>
                  <Link
                    href={`/dashboard/manager/bookings/${booking.id}`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                    )}
                  >
                    Manage event
                  </Link>
                </div>
              </article>
            ))}
          </div>
          {totalPages > 1 && (
            <nav
              className="mt-6 flex items-center justify-between gap-3"
              aria-label="Event pages"
            >
              <p className="text-muted-foreground text-sm">
                Page {page} of {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || eventsQuery.isFetching}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || eventsQuery.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
