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
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const bookingsQuery = useQuery({
    queryKey: ["customer-bookings", page, status, search],
    queryFn: ({ signal }) =>
      fetchCustomerBookings({ page, status, search, signal }),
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

      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(14rem,1fr)_auto_auto] sm:items-center">
        <label className="sr-only" htmlFor="booking-search">
          Search packages
        </label>
        <Input
          id="booking-search"
          type="search"
          placeholder="Search package names"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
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
            <option value="all">All bookings</option>
            <option value="Pending">Pending</option>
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
          <div className="space-y-3 md:hidden">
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
          <div className="border-border bg-card hidden overflow-hidden rounded-2xl border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Package and event</TableHead>
                  <TableHead>Event date</TableHead>
                  <TableHead>Guests</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>
                    <span className="sr-only">Booking details</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell>
                      <p className="font-medium">
                        {booking.packageSnapshot.name}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {booking.eventType}
                      </p>
                    </TableCell>
                    <TableCell>{formatEventDate(booking.eventDate)}</TableCell>
                    <TableCell>{booking.guestCount}</TableCell>
                    <TableCell>{formatBdt(booking.totalAmount)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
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
                        <span className="text-muted-foreground text-xs">
                          {booking.paymentStatus}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/dashboard/customer/bookings/${booking.id}`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                        )}
                      >
                        Details
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={setPage}
                label="Booking pages"
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
