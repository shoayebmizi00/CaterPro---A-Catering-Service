"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchCustomerBookings, formatBdt } from "./api";

function formatEventDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function CustomerBookingList() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const bookingsQuery = useQuery({
    queryKey: ["customer-bookings", page, status],
    queryFn: ({ signal }) => fetchCustomerBookings({ page, status, signal }),
  });
  const bookings = bookingsQuery.data?.data ?? [];
  const meta = bookingsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const total = typeof meta?.total === "number" ? meta.total : bookings.length;

  return (
    <section>
      <SectionHeader
        eyebrow="Customer workspace"
        title="Your bookings"
        description="Review event details, track each request, and cancel a request while it is still Pending."
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {total} {total === 1 ? "booking" : "bookings"}
        </p>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Status</span>
          <select
            className="border-input bg-card h-11 min-w-44 rounded-xl border px-3 text-sm"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
            aria-label="Filter bookings by status"
          >
            <option value="all">All bookings</option>
            <option value="Pending">Pending</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Preparation">Preparation</option>
            <option value="In Progress">In progress</option>
            <option value="Completed">Completed</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>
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
          title="Bookings could not be loaded"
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
            status === "all"
              ? "No booking requests yet"
              : "No matching bookings"
          }
          description={
            status === "all"
              ? "When you submit a request for a catering package, its event details and status will appear here."
              : "Choose another status to see more of your booking history."
          }
          action={
            status === "all" ? (
              <Link href="/packages" className={buttonVariants()}>
                Explore catering packages
              </Link>
            ) : undefined
          }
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
                    <Badge
                      variant={
                        booking.bookingStatus === "Pending"
                          ? "secondary"
                          : booking.bookingStatus === "Cancelled" ||
                              booking.bookingStatus === "Rejected"
                            ? "destructive"
                            : "default"
                      }
                    >
                      {booking.bookingStatus}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground mt-2 text-sm">
                    {booking.eventType} · {formatEventDate(booking.eventDate)}
                  </p>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {booking.eventLocation.venueName},{" "}
                    {booking.eventLocation.city} · {booking.guestCount} guests
                  </p>
                  <p className="text-muted-foreground mt-2 text-xs">
                    Progress:{" "}
                    {booking.statusHistory.length > 0
                      ? booking.statusHistory
                          .map((entry) => entry.to)
                          .join(" → ")
                      : booking.bookingStatus}
                    {booking.paymentEligibleAt ? " · Payment eligible" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <div className="sm:text-right">
                    <p className="text-muted-foreground text-xs">Total</p>
                    <p className="font-semibold">
                      {formatBdt(booking.totalAmount)}
                    </p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      Payment: {booking.paymentStatus}
                    </p>
                  </div>
                  <Link
                    href={`/dashboard/customer/bookings/${booking.id}`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                    )}
                  >
                    View details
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
