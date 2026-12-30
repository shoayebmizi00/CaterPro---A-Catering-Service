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
import {
  cancelAdminBooking,
  fetchAdminBooking,
  recordAdminBookingInvestigation,
  resolveAdminBookingIssue,
} from "./api";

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
  const [resolutionNote, setResolutionNote] = useState("");
  const [pendingResolution, setPendingResolution] = useState<
    "Resolved" | "Dismissed" | null
  >(null);
  const [cancelReason, setCancelReason] = useState("");
  const [confirmCancelBooking, setConfirmCancelBooking] = useState(false);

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

  const resolveIssueMutation = useMutation({
    mutationFn: (input: {
      status: "Resolved" | "Dismissed";
      resolutionNote: string;
    }) => resolveAdminBookingIssue(bookingId, input),
    onSuccess: async (updated, variables) => {
      queryClient.setQueryData(["admin-booking", bookingId], updated);
      toast.success(
        variables.status === "Resolved"
          ? "Issue marked as resolved."
          : "Issue dismissed.",
      );
      setResolutionNote("");
      setPendingResolution(null);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin-booking", bookingId],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin-bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => {
      setPendingResolution(null);
      toast.error(error.message);
    },
  });

  const cancelBookingMutation = useMutation({
    mutationFn: (value: string) => cancelAdminBooking(bookingId, value),
    onSuccess: async (updated) => {
      queryClient.setQueryData(["admin-booking", bookingId], updated);
      toast.success("Booking cancelled by administrator.");
      setCancelReason("");
      setConfirmCancelBooking(false);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin-booking", bookingId],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin-bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => {
      setConfirmCancelBooking(false);
      toast.error(error.message);
    },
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
  const openIssue = booking.issueReport?.status === "Open";
  const canCancelBooking =
    ["Pending", "Confirmed", "Preparation", "In Progress"].includes(
      booking.bookingStatus,
    ) && booking.paymentStatus !== "Paid";
  const resolutionNoteValid = resolutionNote.trim().length >= 5;
  const cancelReasonValid = cancelReason.trim().length >= 10;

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
          {booking.issueReport && (
            <InfoBlock title="Reported booking issue">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={openIssue ? "secondary" : "default"}>
                  {booking.issueReport.status}
                </Badge>
                <span className="text-muted-foreground text-xs">
                  Reported by {booking.issueReport.reportedByRole} on{" "}
                  {formatDate(booking.issueReport.reportedAt, true)}
                </span>
              </div>
              <p className="mt-3 text-sm whitespace-pre-wrap">
                {booking.issueReport.reason}
              </p>
              {booking.issueReport.resolutionNote && (
                <p className="text-muted-foreground mt-3 text-xs leading-5">
                  Resolution note: {booking.issueReport.resolutionNote}
                </p>
              )}
              {openIssue && (
                <div className="mt-4 space-y-3">
                  <FormField
                    id="issue-resolution-note"
                    label="Resolution note"
                    description="At least 5 characters. The reporter receives this note in their notifications."
                  >
                    <Textarea
                      id="issue-resolution-note"
                      rows={2}
                      maxLength={1000}
                      value={resolutionNote}
                      placeholder="Describe how the issue was handled."
                      onChange={(event) =>
                        setResolutionNote(event.target.value)
                      }
                    />
                  </FormField>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        !resolutionNoteValid || resolveIssueMutation.isPending
                      }
                      onClick={() => setPendingResolution("Resolved")}
                    >
                      Resolve issue
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        !resolutionNoteValid || resolveIssueMutation.isPending
                      }
                      onClick={() => setPendingResolution("Dismissed")}
                    >
                      Dismiss issue
                    </Button>
                  </div>
                </div>
              )}
            </InfoBlock>
          )}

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

          <div className="border-border mt-6 border-t pt-5">
            <h3 className="font-medium">Administrative cancellation</h3>
            {canCancelBooking ? (
              <>
                <p className="text-muted-foreground mt-2 text-xs leading-5">
                  Cancel this booking for policy violations or fraudulent
                  activity. The customer and manager are notified with your
                  reason.
                </p>
                <FormField
                  id="booking-cancel-reason"
                  label="Cancellation reason"
                  description="At least 10 characters."
                  className="mt-3"
                >
                  <Textarea
                    id="booking-cancel-reason"
                    rows={3}
                    maxLength={1000}
                    value={cancelReason}
                    placeholder="Explain why this booking is being cancelled."
                    onChange={(event) => setCancelReason(event.target.value)}
                  />
                </FormField>
                <Button
                  type="button"
                  variant="destructive"
                  className="mt-3 w-full"
                  disabled={
                    !cancelReasonValid || cancelBookingMutation.isPending
                  }
                  onClick={() => setConfirmCancelBooking(true)}
                >
                  Cancel booking
                </Button>
              </>
            ) : (
              <p className="text-muted-foreground mt-2 text-xs leading-5">
                Completed, paid, rejected, or already cancelled bookings cannot
                be cancelled by an administrator.
              </p>
            )}
          </div>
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

      <ConfirmationDialog
        open={pendingResolution !== null}
        onOpenChange={(open) => {
          if (!open) setPendingResolution(null);
        }}
        title={
          pendingResolution === "Resolved"
            ? "Mark this issue as resolved?"
            : "Dismiss this issue report?"
        }
        description={
          pendingResolution === "Resolved"
            ? "The reporter is notified with your resolution note, and the report is archived as resolved."
            : "The reporter is notified with your note, and the report is archived as dismissed."
        }
        confirmLabel={
          resolveIssueMutation.isPending ? "Saving…" : "Confirm decision"
        }
        confirmDisabled={resolveIssueMutation.isPending || !pendingResolution}
        destructive={pendingResolution === "Dismissed"}
        onConfirm={() => {
          if (pendingResolution) {
            resolveIssueMutation.mutate({
              status: pendingResolution,
              resolutionNote: resolutionNote.trim(),
            });
          }
        }}
      />

      <ConfirmationDialog
        open={confirmCancelBooking}
        onOpenChange={setConfirmCancelBooking}
        title="Cancel this booking as an administrator?"
        description="This moves the booking to Cancelled and notifies the customer and manager with your reason. This action cannot be undone."
        confirmLabel={
          cancelBookingMutation.isPending ? "Cancelling…" : "Cancel booking"
        }
        confirmDisabled={cancelBookingMutation.isPending || !cancelReasonValid}
        destructive
        onConfirm={() => cancelBookingMutation.mutate(cancelReason.trim())}
      />
    </section>
  );
}
