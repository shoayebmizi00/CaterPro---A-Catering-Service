"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { BookingIssueReport } from "./booking-issue-report";
import {
  decideManagerBooking,
  fetchManagerBooking,
  formatBdt,
  reportManagerBookingIssue,
  updateManagerBookingStatus,
} from "./api";

type ManagerDecision = "accept" | "reject";
type NextEventStatus = "Preparation" | "In Progress" | "Completed";

const nextEventStatus: Record<string, NextEventStatus | undefined> = {
  Confirmed: "Preparation",
  Preparation: "In Progress",
  "In Progress": "Completed",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ManagerBookingDetail({ bookingId }: { bookingId: string }) {
  const queryClient = useQueryClient();
  const [decisionToConfirm, setDecisionToConfirm] =
    useState<ManagerDecision | null>(null);
  const [statusToConfirm, setStatusToConfirm] =
    useState<NextEventStatus | null>(null);
  const bookingQuery = useQuery({
    queryKey: ["manager-booking", bookingId],
    queryFn: ({ signal }) => fetchManagerBooking(bookingId, signal),
    enabled: /^[a-f\d]{24}$/i.test(bookingId),
    retry: 0,
  });

  async function refreshManagerBookingViews() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["manager-booking", bookingId],
      }),
      queryClient.invalidateQueries({ queryKey: ["manager-bookings"] }),
      queryClient.invalidateQueries({ queryKey: ["manager-events"] }),
    ]);
  }

  const decisionMutation = useMutation({
    mutationFn: (decision: ManagerDecision) =>
      decideManagerBooking(bookingId, decision),
    onSuccess: async (_booking, decision) => {
      toast.success(
        decision === "accept" ? "Booking accepted." : "Booking rejected.",
      );
      await refreshManagerBookingViews();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const statusMutation = useMutation({
    mutationFn: (status: NextEventStatus) =>
      updateManagerBookingStatus(bookingId, status),
    onSuccess: async (_booking, status) => {
      toast.success(
        status === "Completed"
          ? "Event completed. The booking remains Unpaid and is eligible for payment."
          : `Event moved to ${status}.`,
      );
      await refreshManagerBookingViews();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!/^[a-f\d]{24}$/i.test(bookingId)) {
    return (
      <ErrorState
        title="Invalid booking link"
        description="The booking ID in this link is not valid."
        action={
          <Link
            href="/dashboard/manager/bookings"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to booking requests
          </Link>
        }
      />
    );
  }

  if (bookingQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading booking">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (bookingQuery.isError) {
    return (
      <ErrorState
        title="Booking details unavailable"
        description={bookingQuery.error.message}
        action={
          <Link
            href="/dashboard/manager/bookings"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to booking requests
          </Link>
        }
      />
    );
  }

  const booking = bookingQuery.data;
  const nextStatus = nextEventStatus[booking.bookingStatus];
  const mutationError = decisionMutation.error ?? statusMutation.error;

  return (
    <section>
      <Link
        href="/dashboard/manager/bookings"
        className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        All booking requests
      </Link>
      <SectionHeader
        className="mt-4"
        eyebrow={booking.packageSnapshot.categoryName}
        title={booking.packageSnapshot.name}
        description={`${booking.eventType} · ${formatDate(booking.eventDate)}`}
        action={<Badge>{booking.bookingStatus}</Badge>}
      />

      {mutationError && (
        <ErrorState
          className="mb-6"
          title="Booking update failed"
          description={mutationError.message}
        />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <section className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h2 className="font-display text-2xl">Customer and event</h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Customer</dt>
                <dd className="mt-1 font-medium">
                  {booking.customer?.name ?? "Customer account unavailable"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="mt-1 font-medium">
                  {booking.customer?.email ?? "Not available"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="mt-1 font-medium">
                  {booking.customer?.phone ?? "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Guest count</dt>
                <dd className="mt-1 font-medium">{booking.guestCount}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Venue</dt>
                <dd className="mt-1 font-medium">
                  {booking.eventLocation.venueName},{" "}
                  {booking.eventLocation.addressLine},{" "}
                  {booking.eventLocation.city},{" "}
                  {booking.eventLocation.postalCode},{" "}
                  {booking.eventLocation.country}
                </dd>
              </div>
              {booking.specialInstructions && (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">
                    Special instructions
                  </dt>
                  <dd className="mt-1 font-medium whitespace-pre-wrap">
                    {booking.specialInstructions}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          <section className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h2 className="font-display text-2xl">Package snapshot</h2>
            <p className="text-muted-foreground mt-3 text-sm leading-6">
              {booking.packageSnapshot.description}
            </p>
            {booking.menuSnapshot.length > 0 && (
              <ul className="divide-border mt-4 divide-y border-y">
                {booking.menuSnapshot.map((item, index) => (
                  <li
                    className="flex flex-wrap items-start justify-between gap-3 py-3"
                    key={`${item.name}-${index}`}
                  >
                    <div>
                      <p className="font-medium">{item.name}</p>
                      {item.description && (
                        <p className="text-muted-foreground mt-1 text-sm">
                          {item.description}
                        </p>
                      )}
                    </div>
                    <span className="text-muted-foreground text-xs">
                      {item.category}
                      {item.isIncluded ? " · Included" : " · Optional"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <BookingIssueReport
            booking={booking}
            report={(reason) => reportManagerBookingIssue(booking.id, reason)}
            onReported={(updated) => {
              queryClient.setQueryData(["manager-booking", bookingId], updated);
              void queryClient.invalidateQueries({
                queryKey: ["manager-bookings"],
              });
              void queryClient.invalidateQueries({
                queryKey: ["manager-events"],
              });
            }}
          />

          <section className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h2 className="font-display text-2xl">Status history</h2>
            <ol className="mt-4 space-y-3">
              {booking.statusHistory.map((entry, index) => (
                <li
                  className="flex flex-wrap items-start justify-between gap-2 text-sm"
                  key={`${entry.to}-${entry.changedAt ?? index}`}
                >
                  <div>
                    <p className="font-medium">
                      {entry.from ? `${entry.from} → ` : ""}
                      {entry.to}
                      <span className="text-muted-foreground font-normal">
                        {" "}
                        · {entry.actorRole}
                      </span>
                    </p>
                    {entry.reason && (
                      <p className="text-muted-foreground mt-1">
                        {entry.reason}
                      </p>
                    )}
                  </div>
                  <time className="text-muted-foreground text-xs">
                    {entry.changedAt ? formatDate(entry.changedAt) : "—"}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="border-border bg-muted/50 rounded-2xl border p-5">
          <h2 className="font-display text-2xl">Booking decision</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Per person</dt>
              <dd>{formatBdt(booking.pricePerPerson)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Guests</dt>
              <dd>{booking.guestCount}</dd>
            </div>
            <div className="border-border flex justify-between gap-4 border-t pt-3 font-semibold">
              <dt>Total</dt>
              <dd>{formatBdt(booking.totalAmount)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Payment status</dt>
              <dd>{booking.paymentStatus}</dd>
            </div>
          </dl>
          {booking.decision && (
            <p className="text-muted-foreground mt-4 text-xs leading-5">
              Decision recorded{" "}
              {booking.decision.decidedAt
                ? formatDate(booking.decision.decidedAt)
                : "at an unknown time"}
              {booking.decision.reason ? `: ${booking.decision.reason}` : "."}
            </p>
          )}
          {booking.bookingStatus === "Pending" ? (
            <div className="mt-5 grid gap-2">
              <Button
                type="button"
                disabled={decisionMutation.isPending}
                onClick={() => setDecisionToConfirm("accept")}
              >
                Accept booking
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={decisionMutation.isPending}
                onClick={() => setDecisionToConfirm("reject")}
              >
                Reject booking
              </Button>
            </div>
          ) : nextStatus ? (
            <Button
              type="button"
              className="mt-5 w-full"
              disabled={statusMutation.isPending}
              onClick={() => setStatusToConfirm(nextStatus)}
            >
              Move to {nextStatus}
            </Button>
          ) : booking.bookingStatus === "Completed" ? (
            <p className="text-brand-forest mt-5 text-sm font-medium">
              Payment eligible · {booking.paymentStatus}
            </p>
          ) : null}
          <p className="text-muted-foreground mt-4 text-xs leading-5">
            The package snapshot and booking amount are fixed. Event completion
            makes the booking eligible for payment but never marks it Paid.
          </p>
        </aside>
      </div>

      <ConfirmationDialog
        open={decisionToConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setDecisionToConfirm(null);
        }}
        title={
          decisionToConfirm === "accept"
            ? "Accept this booking?"
            : "Reject this booking?"
        }
        description={
          decisionToConfirm === "accept"
            ? "This confirms the booking and starts the event workflow. The package snapshot and total will not change."
            : "This rejects the Pending request. The customer will be notified, and the decision cannot be reversed here."
        }
        confirmLabel={
          decisionMutation.isPending
            ? "Saving…"
            : decisionToConfirm === "accept"
              ? "Accept booking"
              : "Reject booking"
        }
        confirmDisabled={decisionMutation.isPending}
        onConfirm={() => {
          if (decisionToConfirm) decisionMutation.mutate(decisionToConfirm);
        }}
        destructive={decisionToConfirm === "reject"}
      />
      <ConfirmationDialog
        open={statusToConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setStatusToConfirm(null);
        }}
        title={
          statusToConfirm === "Completed"
            ? "Complete this event?"
            : `Move event to ${statusToConfirm ?? "next stage"}?`
        }
        description={
          statusToConfirm === "Completed"
            ? "The customer will be notified and the booking will become eligible for payment. Payment status will remain Unpaid."
            : "This advances the event to its next workflow stage and notifies the customer."
        }
        confirmLabel={statusMutation.isPending ? "Saving…" : "Confirm update"}
        confirmDisabled={statusMutation.isPending}
        onConfirm={() => {
          if (statusToConfirm) statusMutation.mutate(statusToConfirm);
        }}
      />
    </section>
  );
}
