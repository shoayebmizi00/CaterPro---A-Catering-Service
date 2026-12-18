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
import { fetchAdminPayment, recordAdminPaymentInvestigation } from "./api";

function statusVariant(status: string) {
  if (status === "Paid") return "default";
  if (status === "Failed" || status === "Cancelled" || status === "Expired") {
    return "destructive";
  }
  if (status === "Refunded") return "outline";
  return "secondary";
}

function formatDate(value: string | null, withTime = false) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(new Date(value));
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-border border-b py-2.5 last:border-0">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-1 text-sm break-all">{value}</p>
    </div>
  );
}

export function AdminTransactionDetail({ paymentId }: { paymentId: string }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const paymentQuery = useQuery({
    queryKey: ["admin-transaction", paymentId],
    queryFn: ({ signal }) => fetchAdminPayment(paymentId, signal),
  });

  const investigationMutation = useMutation({
    mutationFn: (value: string) =>
      recordAdminPaymentInvestigation(paymentId, value),
    onSuccess: async () => {
      toast.success("Investigation note recorded in the audit trail.");
      setReason("");
      await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const payment = paymentQuery.data;

  if (paymentQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading transaction">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (paymentQuery.isError || !payment) {
    return (
      <ErrorState
        title="Transaction could not be loaded"
        description={
          paymentQuery.error?.message ?? "The transaction was not found."
        }
        action={
          <Button variant="outline" onClick={() => void paymentQuery.refetch()}>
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
        href="/dashboard/admin/transactions"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to transactions
      </Link>

      <SectionHeader
        eyebrow="Transaction investigation"
        title={payment.transactionId}
        description={payment.bookingReference}
        className="mt-6"
        action={
          <div className="flex flex-wrap gap-2">
            <Badge variant={statusVariant(payment.paymentStatus)}>
              {payment.paymentStatus}
            </Badge>
            {payment.verified && <Badge variant="secondary">verified</Badge>}
          </div>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
              <h3 className="font-medium">Transaction</h3>
              <div className="mt-3">
                <Field label="Transaction ID" value={payment.transactionId} />
                <Field
                  label="Amount"
                  value={`${formatBdt(payment.amount)} ${payment.currency}`}
                />
                <Field label="Provider" value={payment.provider} />
                <Field
                  label="Payment method"
                  value={payment.paymentMethod ?? "Unavailable"}
                />
                <Field
                  label="Status"
                  value={
                    <span className="capitalize">{payment.paymentStatus}</span>
                  }
                />
                <Field
                  label="Created"
                  value={formatDate(payment.createdAt, true)}
                />
                <Field
                  label="Verified"
                  value={
                    payment.verifiedAt
                      ? formatDate(payment.verifiedAt, true)
                      : "Not verified"
                  }
                />
              </div>
            </div>

            <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
              <h3 className="font-medium">Related records</h3>
              <div className="mt-3">
                <Field
                  label="Customer"
                  value={
                    payment.customer ? (
                      <>
                        {payment.customer.name}
                        <span className="text-muted-foreground block text-xs break-all">
                          {payment.customer.email}
                        </span>
                        <Link
                          href={`/dashboard/admin/customers/${payment.customer.id}`}
                          className="text-brand-forest mt-1 inline-block text-xs underline-offset-4 hover:underline"
                        >
                          View account
                        </Link>
                      </>
                    ) : (
                      "Unknown"
                    )
                  }
                />
                <Field
                  label="Manager"
                  value={
                    payment.manager ? (
                      <>
                        {payment.manager.businessName || payment.manager.name}
                        <Link
                          href={`/dashboard/admin/managers/${payment.manager.id}`}
                          className="text-brand-forest mt-1 inline-block text-xs underline-offset-4 hover:underline"
                        >
                          View account
                        </Link>
                      </>
                    ) : (
                      "Unavailable"
                    )
                  }
                />
                <Field label="Booking" value={payment.bookingReference} />
                <Field
                  label="Event date"
                  value={formatDate(payment.eventDate)}
                />
                <Field
                  label="Booking record"
                  value={
                    <Link
                      href={`/dashboard/admin/bookings/${payment.bookingId}`}
                      className="text-brand-forest underline-offset-4 hover:underline"
                    >
                      Open booking
                    </Link>
                  }
                />
              </div>
            </div>
          </div>

          <div className="border-brand-burgundy/25 bg-brand-burgundy/5 rounded-2xl border p-5 sm:p-6">
            <h3 className="font-medium">Financial integrity</h3>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              This interface never edits payment status. Paid, Pending, Failed,
              and Refunded values are written only by the payment gateway and
              verified webhook flow, so revenue reporting stays reconcilable.
              Use an investigation note when a transaction needs follow-up.
            </p>
          </div>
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
            Notes are appended to the administrative audit trail with your
            administrator identity.
          </p>

          <FormField
            id="transaction-investigation"
            label="Reason"
            description="At least 10 characters."
            className="mt-4"
          >
            <Textarea
              id="transaction-investigation"
              value={reason}
              placeholder="Describe the discrepancy you are investigating."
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
        description="The note is stored in the platform audit trail. No transaction amount or status is modified."
        confirmLabel={
          investigationMutation.isPending ? "Recording…" : "Record note"
        }
        confirmDisabled={investigationMutation.isPending || !reasonValid}
        onConfirm={() => investigationMutation.mutate(reason.trim())}
      />
    </section>
  );
}
