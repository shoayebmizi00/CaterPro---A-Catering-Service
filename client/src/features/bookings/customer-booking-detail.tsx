"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { BookingReview } from "@/features/reviews/booking-review";
import { BookingIssueReport } from "./booking-issue-report";
import {
  cancelCustomerBooking,
  createSslCommerzPaymentSession,
  fetchCustomerBooking,
  formatBdt,
  reportCustomerBookingIssue,
  verifySslCommerzPayment,
  type CustomerBooking,
} from "./api";

const eventSteps = [
  { key: "confirmedAt", label: "Confirmed" },
  { key: "preparationAt", label: "Preparation" },
  { key: "inProgressAt", label: "In progress" },
  { key: "completedAt", label: "Completed" },
] as const;

function formatEventDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(value));
}

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getPaymentReturnParams() {
  if (typeof window === "undefined") return "|";
  const params = new URLSearchParams(window.location.search);
  return `${params.get("payment") ?? ""}|${params.get("tran_id") ?? ""}`;
}

export function CustomerBookingDetail({ bookingId }: { bookingId: string }) {
  const queryClient = useQueryClient();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const processedTransactionId = useRef<string | null>(null);
  const paymentReturnParams = useSyncExternalStore(
    subscribeToLocation,
    getPaymentReturnParams,
    () => "|",
  );
  const [paymentResult, transactionId] = paymentReturnParams.split("|");
  const bookingQuery = useQuery({
    queryKey: ["customer-booking", bookingId],
    queryFn: ({ signal }) => fetchCustomerBooking(bookingId, signal),
    enabled: /^[a-f\d]{24}$/i.test(bookingId),
    retry: 0,
  });
  const cancelMutation = useMutation({
    mutationFn: () => cancelCustomerBooking(bookingId),
    onSuccess: async (booking) => {
      queryClient.setQueryData(["customer-booking", bookingId], booking);
      toast.success("Booking request cancelled.");
      await queryClient.invalidateQueries({
        queryKey: ["customer-bookings"],
      });
    },
    onError: (error) => toast.error(error.message),
  });
  const verifyPaymentMutation = useMutation({
    mutationFn: verifySslCommerzPayment,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({
        queryKey: ["customer-booking", bookingId],
      });
      if (result.verified && result.paymentStatus === "Paid") {
        queryClient.setQueryData<CustomerBooking>(
          ["customer-booking", bookingId],
          (booking) =>
            booking ? { ...booking, paymentStatus: "Paid" } : booking,
        );
      }
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname,
      );
      window.dispatchEvent(new PopStateEvent("popstate"));
    },
  });
  const checkoutMutation = useMutation({
    mutationFn: () => createSslCommerzPaymentSession(bookingId),
    onSuccess: ({ redirectUrl }) => {
      window.location.assign(redirectUrl);
    },
    onError: (error) => toast.error(error.message),
  });
  const verifyPayment = verifyPaymentMutation.mutate;

  useEffect(() => {
    if (paymentResult !== "success" && paymentResult !== "pending") return;
    if (!transactionId) {
      return;
    }
    if (processedTransactionId.current === transactionId) return;

    processedTransactionId.current = transactionId;
    verifyPayment(transactionId);
  }, [paymentResult, transactionId, verifyPayment]);

  const paymentNotice = verifyPaymentMutation.isPending
    ? {
        kind: "pending",
        message: "Verifying your payment with SSLCommerz…",
        referenceId: verifyPaymentMutation.variables,
      }
    : verifyPaymentMutation.isError
      ? {
          kind: "error",
          message: verifyPaymentMutation.error.message,
          referenceId: verifyPaymentMutation.variables,
        }
      : verifyPaymentMutation.isSuccess
        ? {
            kind: verifyPaymentMutation.data.verified ? "success" : "pending",
            message: verifyPaymentMutation.data.verified
              ? "SSLCommerz confirmed your payment. Your booking is now marked Paid."
              : "SSLCommerz has not confirmed payment yet. Your booking will remain unpaid until confirmation.",
            referenceId: undefined,
          }
        : paymentResult === "cancelled"
          ? {
              kind: "cancelled",
              message: "Checkout was cancelled. Your booking remains unpaid.",
              referenceId: undefined,
            }
          : paymentResult === "failed"
            ? {
                kind: "error",
                message:
                  "Payment failed. Your booking remains unpaid, and you can try again.",
                referenceId: undefined,
              }
            : (paymentResult === "success" || paymentResult === "pending") &&
                !transactionId
              ? {
                  kind: "error",
                  message: "SSLCommerz did not return a transaction reference.",
                  referenceId: undefined,
                }
              : null;

  if (!/^[a-f\d]{24}$/i.test(bookingId)) {
    return (
      <ErrorState
        title="Invalid booking link"
        description="The booking ID in this link is not valid."
        action={
          <Link
            href="/dashboard/customer/bookings"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to bookings
          </Link>
        }
      />
    );
  }

  if (bookingQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading booking">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-64 w-full rounded-2xl" />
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
            href="/dashboard/customer/bookings"
            className={buttonVariants({ variant: "outline" })}
          >
            Back to bookings
          </Link>
        }
      />
    );
  }

  const booking = bookingQuery.data;

  return (
    <section>
      <Link
        href="/dashboard/customer/bookings"
        className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        All bookings
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
            {booking.packageSnapshot.categoryName}
          </p>
          <h2 className="font-display mt-2 text-3xl tracking-tight sm:text-4xl">
            {booking.packageSnapshot.name}
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            Request {booking.id}
          </p>
        </div>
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

      {cancelMutation.isError && (
        <ErrorState
          className="mt-6"
          title="Cancellation failed"
          description={cancelMutation.error.message}
        />
      )}

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-6">
          <section className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h3 className="font-display text-2xl">Event details</h3>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Event</dt>
                <dd className="mt-1 font-medium">{booking.eventType}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Date and time</dt>
                <dd className="mt-1 font-medium">
                  {formatEventDate(booking.eventDate)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Venue</dt>
                <dd className="mt-1 font-medium">
                  {booking.eventLocation.venueName}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Guest count</dt>
                <dd className="mt-1 font-medium">{booking.guestCount}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Address</dt>
                <dd className="mt-1 font-medium">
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
            <h3 className="font-display text-2xl">Booking progress</h3>
            {booking.bookingStatus === "Pending" ? (
              <p className="text-muted-foreground mt-3 text-sm leading-6">
                Your request is waiting for the catering partner to review it.
              </p>
            ) : booking.bookingStatus === "Rejected" ? (
              <p className="text-muted-foreground mt-3 text-sm leading-6">
                This request was rejected.
                {booking.decision?.reason
                  ? ` Partner note: ${booking.decision.reason}`
                  : ""}
              </p>
            ) : booking.bookingStatus === "Cancelled" ? (
              <p className="text-muted-foreground mt-3 text-sm leading-6">
                This request was cancelled and will not move through event
                preparation.
              </p>
            ) : (
              <ol className="mt-5 grid gap-3 sm:grid-cols-2">
                {eventSteps.map((step) => {
                  const stepDate = booking.eventProgress[step.key];
                  return (
                    <li
                      key={step.key}
                      className="border-border flex items-center justify-between gap-3 rounded-xl border p-3 text-sm"
                    >
                      <span className="font-medium">{step.label}</span>
                      <span className="text-muted-foreground text-xs">
                        {stepDate ? formatEventDate(stepDate) : "Not started"}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h3 className="font-display text-2xl">Package and menu snapshot</h3>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              These are the package details captured when your request was
              submitted. Later package edits do not change this booking.
            </p>
            <p className="mt-4 text-sm leading-6">
              {booking.packageSnapshot.description}
            </p>
            {booking.menuSnapshot.length > 0 ? (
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
            ) : (
              <p className="text-muted-foreground mt-4 text-sm">
                No menu items were listed in this package snapshot.
              </p>
            )}
          </section>

          <BookingIssueReport
            booking={booking}
            report={(reason) => reportCustomerBookingIssue(booking.id, reason)}
            onReported={(updated) => {
              queryClient.setQueryData(
                ["customer-booking", bookingId],
                updated,
              );
              void queryClient.invalidateQueries({
                queryKey: ["customer-bookings"],
              });
            }}
          />

          {booking.bookingStatus === "Completed" && (
            <BookingReview bookingId={booking.id} />
          )}
        </div>

        <aside className="border-border bg-muted/50 rounded-2xl border p-5">
          <h3 className="font-display text-2xl">Payment summary</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Price per person</dt>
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
          <p className="text-muted-foreground mt-4 text-xs leading-5">
            {booking.paymentEligibleAt
              ? `Eligible for payment since ${formatEventDate(booking.paymentEligibleAt)}. Payment status remains ${booking.paymentStatus}.`
              : "Payment is available only after the event is completed."}{" "}
            This booking request does not reserve event-date availability.
          </p>
          {paymentNotice && (
            <div
              className="border-border bg-background mt-4 rounded-lg border p-3 text-sm"
              role="status"
            >
              <p>{paymentNotice.message}</p>
              {paymentNotice.kind === "error" && paymentNotice.referenceId && (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-3"
                  disabled={verifyPaymentMutation.isPending}
                  onClick={() =>
                    verifyPaymentMutation.mutate(paymentNotice.referenceId)
                  }
                >
                  {verifyPaymentMutation.isPending
                    ? "Verifying…"
                    : "Retry verification"}
                </Button>
              )}
            </div>
          )}
          {booking.bookingStatus === "Pending" && (
            <Button
              type="button"
              variant="destructive"
              className="mt-5 w-full"
              onClick={() => setConfirmCancel(true)}
              disabled={cancelMutation.isPending}
            >
              Cancel request
            </Button>
          )}
          {booking.bookingStatus === "Completed" &&
            booking.paymentStatus === "Unpaid" && (
              <div className="mt-5">
                <Button
                  type="button"
                  className="w-full"
                  disabled={checkoutMutation.isPending}
                  onClick={() => checkoutMutation.mutate()}
                >
                  {checkoutMutation.isPending
                    ? "Starting checkout…"
                    : "Pay Now"}
                </Button>
                <p className="text-muted-foreground mt-2 text-xs leading-5">
                  Pay the full booking amount securely through SSLCommerz. Your
                  booking is marked Paid only after SSLCommerz confirms payment.
                </p>
              </div>
            )}
          {booking.bookingStatus === "Cancelled" &&
            booking.cancellation?.cancelledAt && (
              <p className="text-muted-foreground mt-4 text-xs">
                Cancelled {formatEventDate(booking.cancellation.cancelledAt)}
              </p>
            )}
        </aside>
      </div>

      <ConfirmationDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this booking request?"
        description="Only Pending requests can be cancelled. This action cannot be undone."
        confirmLabel={
          cancelMutation.isPending ? "Cancelling…" : "Cancel request"
        }
        onConfirm={() => cancelMutation.mutate()}
        destructive
      />
    </section>
  );
}
