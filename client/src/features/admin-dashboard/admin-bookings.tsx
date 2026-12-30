"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBdt } from "@/features/bookings/api";
import { fetchAdminBookings, fetchAdminUsers } from "./api";

const bookingStatuses = [
  "Pending",
  "Confirmed",
  "Preparation",
  "In Progress",
  "Completed",
  "Rejected",
  "Cancelled",
];

function statusVariant(status: string) {
  if (status === "Completed" || status === "Paid") return "default";
  if (status === "Rejected" || status === "Cancelled" || status === "Failed") {
    return "destructive";
  }
  return "secondary";
}

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium" }).format(
    new Date(value),
  );
}

function dayStart(date: string) {
  return `${date}T00:00:00.000+06:00`;
}

function dayEnd(date: string) {
  return `${date}T23:59:59.999+06:00`;
}

export function AdminBookings() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [managerId, setManagerId] = useState("all");
  const [bookingStatus, setBookingStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [issueStatus, setIssueStatus] = useState("all");
  const [eventDateFrom, setEventDateFrom] = useState("");
  const [eventDateTo, setEventDateTo] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const bookingsQuery = useQuery({
    queryKey: [
      "admin-bookings",
      page,
      search,
      managerId,
      bookingStatus,
      paymentStatus,
      issueStatus,
      eventDateFrom,
      eventDateTo,
    ],
    queryFn: ({ signal }) =>
      fetchAdminBookings({
        page,
        q: search,
        managerId,
        bookingStatus,
        paymentStatus,
        issueStatus,
        eventDateFrom: eventDateFrom ? dayStart(eventDateFrom) : undefined,
        eventDateTo: eventDateTo ? dayEnd(eventDateTo) : undefined,
        signal,
      }),
  });
  const managersQuery = useQuery({
    queryKey: ["admin-managers-filter"],
    queryFn: ({ signal }) =>
      fetchAdminUsers({ role: "manager", page: 1, limit: 100, signal }),
  });

  const bookings = bookingsQuery.data?.data ?? [];
  const meta = bookingsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const total = typeof meta?.total === "number" ? meta.total : bookings.length;
  const managers = managersQuery.data?.data ?? [];

  return (
    <section>
      <SectionHeader
        eyebrow="Platform operations"
        title="All Bookings"
        description="Investigate every booking across all customers and managers. Review reported issues, record investigation notes, and cancel fraudulent or policy-violating bookings. Every intervention is recorded in the audit trail."
      />

      <div className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Customer, manager, package, city"
            aria-label="Search bookings"
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Manager</span>
          <NativeSelect
            value={managerId}
            onChange={(event) => {
              setPage(1);
              setManagerId(event.target.value);
            }}
            aria-label="Filter bookings by manager"
          >
            <option value="all">All managers</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {manager.businessProfile?.name || manager.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Booking</span>
          <NativeSelect
            value={bookingStatus}
            onChange={(event) => {
              setPage(1);
              setBookingStatus(event.target.value);
            }}
            aria-label="Filter by booking status"
          >
            <option value="all">All statuses</option>
            {bookingStatuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Payment</span>
          <NativeSelect
            value={paymentStatus}
            onChange={(event) => {
              setPage(1);
              setPaymentStatus(event.target.value);
            }}
            aria-label="Filter by payment status"
          >
            <option value="all">All payments</option>
            <option value="Paid">Paid</option>
            <option value="Unpaid">Unpaid</option>
          </NativeSelect>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Issue</span>
          <NativeSelect
            value={issueStatus}
            onChange={(event) => {
              setPage(1);
              setIssueStatus(event.target.value);
            }}
            aria-label="Filter by reported issue status"
          >
            <option value="all">All issue states</option>
            <option value="Open">Open issues</option>
            <option value="Resolved">Resolved</option>
            <option value="Dismissed">Dismissed</option>
          </NativeSelect>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Event from</span>
          <Input
            type="date"
            value={eventDateFrom}
            aria-label="Event from date"
            onChange={(event) => {
              setPage(1);
              setEventDateFrom(event.target.value);
            }}
          />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Event to</span>
          <Input
            type="date"
            value={eventDateTo}
            aria-label="Event to date"
            onChange={(event) => {
              setPage(1);
              setEventDateTo(event.target.value);
            }}
          />
        </label>
        {(eventDateFrom || eventDateTo || managerId !== "all") && (
          <Button
            variant="outline"
            onClick={() => {
              setPage(1);
              setEventDateFrom("");
              setEventDateTo("");
              setManagerId("all");
              setIssueStatus("all");
            }}
          >
            Clear date filters
          </Button>
        )}
      </div>

      <p className="text-muted-foreground mb-4 text-sm" aria-live="polite">
        {total} {total === 1 ? "booking" : "bookings"}
      </p>

      {bookingsQuery.isPending ? (
        <div className="space-y-3" role="status" aria-label="Loading bookings">
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-24 w-full rounded-2xl" key={item} />
          ))}
        </div>
      ) : bookingsQuery.isError ? (
        <ErrorState
          title="Bookings could not be loaded"
          description={bookingsQuery.error.message}
          action={
            <Button
              variant="outline"
              onClick={() => void bookingsQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings found"
          description="Try another search, manager, status, or event-date range."
        />
      ) : (
        <>
          <div className="border-border bg-card hidden overflow-hidden rounded-2xl border md:block">
            <div
              role="region"
              aria-label="All bookings table"
              tabIndex={0}
              className="focus-visible:ring-ring overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="bg-muted/70 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Customer
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Event
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Manager
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Amount
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Booking
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Payment
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {bookings.map((booking) => (
                    <tr key={booking.id} className="bg-card">
                      <td className="px-4 py-4">
                        <Link
                          href={`/dashboard/admin/bookings/${booking.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {booking.customer?.name ?? "Unknown customer"}
                        </Link>
                        <p className="text-muted-foreground mt-1 text-xs break-all">
                          {booking.customer?.email ?? ""}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <Link
                          href={`/dashboard/admin/bookings/${booking.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {booking.eventType}
                        </Link>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {formatDate(booking.eventDate)} ·{" "}
                          {booking.eventLocation.city}
                        </p>
                      </td>
                      <td className="text-muted-foreground px-4 py-4">
                        {booking.manager?.businessName ||
                          booking.manager?.name ||
                          "Unassigned"}
                      </td>
                      <td className="px-4 py-4">
                        {formatBdt(booking.totalAmount)}
                      </td>
                      <td className="px-4 py-4">
                        <Badge variant={statusVariant(booking.bookingStatus)}>
                          {booking.bookingStatus}
                        </Badge>
                        {booking.issueReport && (
                          <Badge
                            variant={
                              booking.issueReport.status === "Open"
                                ? "secondary"
                                : "outline"
                            }
                            className="mt-2 flex w-fit"
                          >
                            Issue {booking.issueReport.status}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <Badge variant={statusVariant(booking.paymentStatus)}>
                          {booking.paymentStatus}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ul className="space-y-3 md:hidden">
            {bookings.map((booking) => (
              <li
                key={booking.id}
                className="border-border bg-card rounded-2xl border p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/admin/bookings/${booking.id}`}
                      className="font-medium break-words underline-offset-4 hover:underline"
                    >
                      {booking.eventType}
                    </Link>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {booking.packageSnapshot.name} · {booking.guestCount}{" "}
                      guests
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={statusVariant(booking.bookingStatus)}>
                      {booking.bookingStatus}
                    </Badge>
                    {booking.issueReport && (
                      <Badge
                        variant={
                          booking.issueReport.status === "Open"
                            ? "secondary"
                            : "outline"
                        }
                      >
                        Issue {booking.issueReport.status}
                      </Badge>
                    )}
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0">
                    <dt className="text-muted-foreground text-xs">Customer</dt>
                    <dd className="mt-1 font-medium break-words">
                      {booking.customer?.id ? (
                        <Link
                          href={`/dashboard/admin/customers/${booking.customer.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {booking.customer.name}
                        </Link>
                      ) : (
                        "Unknown customer"
                      )}
                    </dd>
                    {booking.customer?.email && (
                      <dd className="text-muted-foreground text-xs break-all">
                        {booking.customer.email}
                      </dd>
                    )}
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground text-xs">Manager</dt>
                    <dd className="mt-1 break-words">
                      {booking.manager?.businessName ||
                        booking.manager?.name ||
                        "Unassigned"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Event</dt>
                    <dd className="mt-1">
                      {formatDate(booking.eventDate)} ·{" "}
                      {booking.eventLocation.city}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Amount</dt>
                    <dd className="mt-1 font-semibold">
                      {formatBdt(booking.totalAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Payment</dt>
                    <dd className="mt-1">
                      <Badge variant={statusVariant(booking.paymentStatus)}>
                        {booking.paymentStatus}
                      </Badge>
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>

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
