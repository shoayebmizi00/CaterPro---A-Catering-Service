"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchManagerBookings, formatBdt } from "./api";

function formatEventDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusVariant(status: string) {
  if (status === "Pending") return "secondary";
  if (status === "Rejected" || status === "Cancelled") return "destructive";
  return "default";
}

export function ManagerBookingList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("Pending");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);
  const bookingsQuery = useQuery({
    queryKey: ["manager-bookings", page, status, search],
    queryFn: ({ signal }) =>
      fetchManagerBookings({ page, status, search, signal }),
  });
  const bookings = bookingsQuery.data?.data ?? [];
  const meta = bookingsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const total = typeof meta?.total === "number" ? meta.total : bookings.length;

  return (
    <section>
      <SectionHeader
        eyebrow="Catering business"
        title="Booking requests"
        description="Review customer event details and make a decision on each Pending request."
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
        <Input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search package, event, or city"
          aria-label="Search booking requests"
          className="sm:max-w-sm"
        />
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {total} {total === 1 ? "booking" : "bookings"}
        </p>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Status</span>
          <NativeSelect
            className="w-auto min-w-44"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
            aria-label="Filter bookings by status"
          >
            <option value="Pending">Pending</option>
            <option value="all">All bookings</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Preparation">Preparation</option>
            <option value="In Progress">In progress</option>
            <option value="Completed">Completed</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </NativeSelect>
        </label>
      </div>

      {bookingsQuery.isPending ? (
        <div className="space-y-3" role="status" aria-label="Loading bookings">
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-36 w-full rounded-2xl" key={item} />
          ))}
        </div>
      ) : bookingsQuery.isError ? (
        <ErrorState
          title="Booking requests could not be loaded"
          description={bookingsQuery.error.message}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => void bookingsQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          title={
            status === "Pending"
              ? "No requests waiting for review"
              : "No bookings found"
          }
          description="Bookings assigned to your catering account will appear here."
        />
      ) : (
        <>
          <div className="space-y-3">
            {bookings.map((booking) => (
              <article
                key={booking.id}
                className="border-border bg-card grid gap-4 rounded-2xl border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl">
                      {booking.packageSnapshot.name}
                    </h2>
                    <Badge variant={statusVariant(booking.bookingStatus)}>
                      {booking.bookingStatus}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground mt-2 text-sm">
                    {booking.eventType} · {formatEventDate(booking.eventDate)}
                  </p>
                  <p className="mt-1 text-sm">
                    {booking.customer?.name ?? "Customer account unavailable"}
                    <span className="text-muted-foreground">
                      {" "}
                      · {booking.guestCount} guests ·{" "}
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
                    Review booking
                  </Link>
                </div>
              </article>
            ))}
          </div>
          {totalPages > 1 && (
            <nav
              className="mt-6 flex items-center justify-between gap-3"
              aria-label="Booking pages"
            >
              <p className="text-muted-foreground text-sm">
                Page {page} of {totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || bookingsQuery.isFetching}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || bookingsQuery.isFetching}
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
