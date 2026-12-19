"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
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
import { NativeSelect } from "@/components/ui/native-select";
import { formatBdt } from "@/features/bookings/api";
import { fetchCustomerPayments } from "./api";

function formatPaymentDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusVariant(status: string) {
  if (status === "Paid") return "default" as const;
  if (status === "Failed" || status === "Cancelled") {
    return "destructive" as const;
  }
  return "secondary" as const;
}

export function CustomerPaymentHistory() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const paymentsQuery = useQuery({
    queryKey: ["customer-payments", page, status],
    queryFn: ({ signal }) =>
      fetchCustomerPayments({ page, paymentStatus: status, signal }),
  });
  const payments = paymentsQuery.data?.data ?? [];
  const meta = paymentsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const total = typeof meta?.total === "number" ? meta.total : payments.length;

  return (
    <section>
      <SectionHeader
        eyebrow="Account"
        title="Payment history"
        description="Review payment attempts linked to your bookings. Only server-verified payment records are shown here."
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {total} {total === 1 ? "payment record" : "payment records"}
        </p>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Status</span>
          <NativeSelect
            className="w-auto min-w-48"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
            aria-label="Filter payment records by status"
          >
            <option value="all">All payment records</option>
            <option value="Paid">Paid</option>
            <option value="Initiated">Initiated</option>
            <option value="PendingVerification">Pending verification</option>
            <option value="Failed">Failed</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Expired">Expired</option>
          </NativeSelect>
        </label>
      </div>

      {paymentsQuery.isPending ? (
        <div className="space-y-3" role="status" aria-label="Loading payments">
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-20 w-full rounded-xl" key={item} />
          ))}
        </div>
      ) : paymentsQuery.isError ? (
        <ErrorState
          title="Payment history could not be loaded"
          description={paymentsQuery.error.message}
          action={
            <Button
              variant="outline"
              onClick={() => void paymentsQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : payments.length === 0 ? (
        <EmptyState
          title={
            status === "all" ? "No payment records yet" : "No matching payments"
          }
          description={
            status === "all"
              ? "Payment attempts and verified transactions will appear here when they are recorded for your bookings."
              : "Choose another status to see a different set of payment records."
          }
          action={
            <Link
              href="/dashboard/customer/bookings"
              className={buttonVariants({ variant: "outline" })}
            >
              View bookings
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {payments.map((payment) => (
              <article
                key={payment.id}
                className="border-border bg-card rounded-2xl border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {payment.bookingReference}
                    </p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {payment.transactionId}
                    </p>
                  </div>
                  <Badge variant={statusVariant(payment.paymentStatus)}>
                    {payment.paymentStatus}
                  </Badge>
                </div>
                <div className="text-muted-foreground mt-4 flex flex-wrap justify-between gap-2 text-xs">
                  <span>{formatPaymentDate(payment.createdAt)}</span>
                  <span>{payment.provider}</span>
                </div>
                <p className="mt-3 font-semibold">
                  {formatBdt(payment.amount)}
                </p>
              </article>
            ))}
          </div>
          <div className="border-border bg-card hidden overflow-hidden rounded-2xl border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Transaction ID</TableHead>
                  <TableHead>Booking reference</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell className="font-medium">
                      {payment.transactionId}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/dashboard/customer/bookings/${payment.bookingId}`}
                        className="text-brand-forest hover:underline"
                      >
                        {payment.bookingReference}
                      </Link>
                    </TableCell>
                    <TableCell>{formatBdt(payment.amount)}</TableCell>
                    <TableCell>{payment.provider}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(payment.paymentStatus)}>
                        {payment.paymentStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {formatPaymentDate(payment.createdAt)}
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
                label="Payment history pages"
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
