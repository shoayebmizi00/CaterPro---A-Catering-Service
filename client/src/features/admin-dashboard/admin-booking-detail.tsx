"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { formatBdt } from "@/features/bookings/api";
import { fetchAdminBooking, recordAdminBookingInvestigation } from "./api";

function formatDate(value: string | null, withTime = false) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(new Date(value));
}

function statusVariant(status: string) {
  if (status === "Completed" || status === "Paid") return "default";
  if (status === "Rejected" || status === "Cancelled" || status === "Failed") {
    return "destructive";
  }
  return "secondary";
}

function InfoBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
      <h3 className="font-medium">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-border border-b py-2.5 last:border-0">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

export function AdminBookingDetail({ bookingId }: { bookingId: string }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const bookingQuery = useQuery({
    queryKey: ["admin-booking", bookingId],
    queryFn: ({ signal }) => fetchAdminBooking(bookingId, signal),
  });

  const investigationMutation = useMutation({
    mutationFn: (value: string) =>
      recordAdminBookingInvestigation(bookingId, value),
    onSuccess: async () => {
      toast.success("Investigation note recorded in the audit trail.");
      setReason("");
      await queryClient.invalidateQueries({
        queryKey: ["admin-overview"],
      });
    },
    onError: (error) => toast.error(error.message),
  });

  const booking = bookingQuery.data;

  if (bookingQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading booking">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (bookingQuery.isError || !booking) {
    return (
      <ErrorState
        title="Booking could not be loaded"
        description={
          bookingQuery.error?.message ?? "The booking was not found."
        }
        action={
          <Button variant="outline" onClick={() => void bookingQuery.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }

  const reasonValid = reason.trim().length >= 10;

  return (
    <section>
      <Link
        href="/dashboard/admin/bookings"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to all bookings
      </Link>

      <SectionHeader
        eyebrow="Booking investigation"
        title={booking.eventType}
        description={`${booking.packageSnapshot.name} · ${booking.packageSnapshot.categoryName}`}
        className="mt-6"
        action={
          <div className="flex flex-wrap gap-2">
            <Badge variant={statusVariant(booking.bookingStatus)}>
              {booking.bookingStatus}
            </Badge>
            <Badge variant={statusVariant(booking.paymentStatus)}>
              {booking.paymentStatus}
            </Badge>
          </div>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <InfoBlock title="Event details">
              <Field label="Event date" value={formatDate(booking.eventDate)} />
              <Field label="Guests" value={`${booking.guestCount} guests`} />
              <Field
                label="Venue"
                value={
                  <>
                    {booking.eventLocation.venueName}
                    <span className="text-muted-foreground block text-xs">
                      {booking.eventLocation.addressLine},{" "}
                      {booking.eventLocation.city}{" "}
                      {booking.eventLocation.postalCode},{" "}
                      {booking.eventLocation.country}
                    </span>
                  </>
                }
              />
              <Field
                label="Created"
                value={formatDate(booking.createdAt, true)}
              />
            </InfoBlock>

            <InfoBlock title="Parties">
              <Field
                label="Customer"
                value={
                  booking.customer ? (
                    <>
                      {booking.customer.name}
                      <span className="text-muted-foreground block text-xs">
                        {booking.customer.email}
                        {booking.customer.phone
                          ? ` · ${booking.customer.phone}`
                          : ""}
                      </span>
                      <Link
                        href={`/dashboard/admin/customers/${booking.customer.id}`}
                        className="text-brand-forest mt-1 inline-block text-xs underline-offset-4 hover:underline"
                      >
                        View customer account
                      </Link>
                    </>
                  ) : (
                    "Unknown customer"
                  )
                }
              />
              <Field
                label="Manager"
                value={
                  booking.manager ? (
                    <>
                      {booking.manager.businessName || booking.manager.name}
                      <span className="text-muted-foreground block text-xs">
                        {booking.manager.email}
                      </span>
                      <Link
                        href={`/dashboard/admin/managers/${booking.manager.id}`}
                        className="text-brand-forest mt-1 inline-block text-xs underline-offset-4 hover:underline"
                      >
                        View manager account
                      </Link>
                    </>
                  ) : (
                    "Unassigned"
                  )
                }
              />
            </InfoBlock>
          </div>

          <InfoBlock title="Package snapshot">
            <p className="text-sm">{booking.packageSnapshot.description}</p>
            {booking.packageSnapshot.images.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {booking.packageSnapshot.images
                  .slice()
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((image) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={image.url}
                      src={image.url}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full rounded-xl object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ))}
              </div>
            )}
            <ul className="divide-border mt-4 divide-y">
              {booking.menuSnapshot.map((item) => (
                <li
                  key={`${item.category}-${item.name}-${item.sortOrder}`}
                  className="flex items-start justify-between gap-3 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {item.description}
                    </p>
                  </div>
                  <Badge variant="secondary">{item.category}</Badge>
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground mt-4 text-xs leading-5">
              Snapshots are immutable: moderating or archiving the original
              package never changes this booking record.
            </p>
          </InfoBlock>

          <InfoBlock title="Status history">
            {booking.statusHistory.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No status changes have been recorded.
              </p>
            ) : (
              <ol className="space-y-3">
                {booking.statusHistory.map((entry, index) => (
                  <li
                    key={`${entry.to}-${entry.changedAt}-${index}`}
                    className="border-border flex flex-col gap-1 border-l pl-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm">
                        {entry.from ? `${entry.from} → ` : ""}
                        <span className="font-medium">{entry.to}</span>
                      </p>
                      {entry.reason && (
                        <p className="text-muted-foreground mt-0.5 text-xs">
                          {entry.reason}
                        </p>
                      )}
                    </div>
                    <div className="text-muted-foreground shrink-0 text-xs">
                      <span className="capitalize">{entry.actorRole}</span> ·{" "}
                      {formatDate(entry.changedAt, true)}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </InfoBlock>

          <InfoBlock title="Payments">
            {booking.payments?.length ? (
              <ul className="divide-border divide-y">
                {booking.payments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium break-all">
                        {payment.transactionId}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {payment.provider} · created{" "}
                        {formatDate(payment.createdAt, true)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm">
                        {formatBdt(payment.amount)}
                      </span>
                      <Badge variant={statusVariant(payment.paymentStatus)}>
                        {payment.paymentStatus}
                      </Badge>
                      <Link
                        href={`/dashboard/admin/transactions/${payment.id}`}
                        className="text-muted-foreground hover:text-foreground text-xs"
                      >
                        Inspect
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">
                No payment records exist for this booking.
              </p>
            )}
          </InfoBlock>
        </div>

        <aside className="border-border bg-card rounded-2xl border p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck
              aria-hidden="true"
              className="text-brand-forest"
              size={18}
            />
            <h3 className="font-medium">Investigation note</h3>
          </div>
          <p className="text-muted-foreground mt-2 text-xs leading-5">
            Notes are appended to the administrative audit trail. Recording a
            note never changes booking or payment status.
          </p>

          <FormField
            id="booking-investigation"
            label="Reason"
            description="At least 10 characters. Recorded with your admin account."
            className="mt-4"
          >
            <Textarea
              id="booking-investigation"
              value={reason}
              placeholder="Describe what you are investigating."
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>

          <Button
            className="mt-4 w-full"
            disabled={!reasonValid || investigationMutation.isPending}
            onClick={() => setConfirmOpen(true)}
          >
            {investigationMutation.isPending
              ? "Recording…"
              : "Record investigation"}
          </Button>

          <Link
            href="/dashboard/admin"
            className="text-muted-foreground hover:text-foreground mt-4 block text-center text-xs underline-offset-4 hover:underline"
          >
            See all recorded activity
          </Link>
        </aside>
      </div>

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Record this investigation note?"
        description="The note is stored with your administrator identity and appears in the platform audit trail. No booking or payment data is modified."
        confirmLabel={
          investigationMutation.isPending ? "Recording…" : "Record note"
        }
        confirmDisabled={investigationMutation.isPending || !reasonValid}
        onConfirm={() => investigationMutation.mutate(reason.trim())}
      />
    </section>
  );
}
