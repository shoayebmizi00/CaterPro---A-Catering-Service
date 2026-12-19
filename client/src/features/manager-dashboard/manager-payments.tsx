"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { NativeSelect } from "@/components/ui/native-select";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchManagerPayments } from "./api";
import { formatBdt } from "@/features/bookings/api";

function paymentVariant(status: string) {
  if (status === "Paid") return "default";
  if (status === "Failed" || status === "Expired" || status === "Cancelled") {
    return "destructive";
  }
  return "secondary";
}

function formatPaymentDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ManagerPayments() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const paymentsQuery = useQuery({
    queryKey: ["manager-payments", page, status],
    queryFn: ({ signal }) =>
      fetchManagerPayments({ page, paymentStatus: status, signal }),
  });
  const payments = paymentsQuery.data?.data ?? [];
  const meta = paymentsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const total = typeof meta?.total === "number" ? meta.total : payments.length;

  return (
    <section>
      <SectionHeader
        eyebrow="Payments & revenue"
        title="Transaction history"
        description="Read-only payment records from bookings assigned to your business. Only verified successful payments count as received revenue."
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {total} {total === 1 ? "transaction" : "transactions"}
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
            aria-label="Filter payment transactions by status"
          >
            <option value="all">All transactions</option>
            <option value="Paid">Successful</option>
            <option value="Initiated">Initiated</option>
            <option value="PendingVerification">Pending verification</option>
            <option value="Failed">Failed</option>
            <option value="Cancelled">Cancelled</option>
            <option value="Expired">Expired</option>
          </NativeSelect>
        </label>
      </div>

      {paymentsQuery.isPending ? (
        <div
          className="space-y-3"
          role="status"
          aria-label="Loading payment history"
        >
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-28 w-full rounded-2xl" key={item} />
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
          title="No payment transactions yet"
          description="Transactions will appear here only after the payment service records them. Completed unpaid events are not counted as revenue."
          action={
            <Link
              href="/dashboard/manager/events"
              className={buttonVariants({ variant: "outline" })}
            >
              View events
            </Link>
          }
        />
      ) : (
        <>
          <div className="border-border bg-card hidden overflow-hidden rounded-2xl border md:block">
            <div
              role="region"
              aria-label="Payment history table"
              tabIndex={0}
              className="focus-visible:ring-ring overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-muted/70 text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Customer / booking
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Transaction
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Method
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border bg-card divide-y">
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="px-4 py-4">
                        <p className="font-medium">{payment.customerName}</p>
                        <Link
                          href={`/dashboard/manager/bookings/${payment.bookingId}`}
                          className="text-brand-forest mt-1 inline-block text-xs underline-offset-4 hover:underline"
                        >
                          {payment.bookingReference}
                        </Link>
                      </td>
                      <td className="px-4 py-4 font-mono text-xs">
                        {payment.transactionId}
                      </td>
                      <td className="px-4 py-4">
                        <p>{payment.provider}</p>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {payment.paymentMethod ?? "Method unavailable"}
                        </p>
                      </td>
                      <td className="px-4 py-4 font-medium">
                        {formatBdt(payment.amount)}
                      </td>
                      <td className="px-4 py-4">
                        <Badge variant={paymentVariant(payment.paymentStatus)}>
                          {payment.paymentStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        {formatPaymentDate(
                          payment.verifiedAt ?? payment.createdAt,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ul className="space-y-3 md:hidden">
            {payments.map((payment) => (
              <li
                key={payment.id}
                className="border-border bg-card rounded-2xl border p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {payment.customerName}
                    </p>
                    <Link
                      href={`/dashboard/manager/bookings/${payment.bookingId}`}
                      className="text-brand-forest mt-1 inline-block text-xs underline-offset-4 hover:underline"
                    >
                      {payment.bookingReference}
                    </Link>
                  </div>
                  <Badge variant={paymentVariant(payment.paymentStatus)}>
                    {payment.paymentStatus}
                  </Badge>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Amount</p>
                    <p className="mt-1 font-semibold">
                      {formatBdt(payment.amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">
                      Provider / method
                    </p>
                    <p className="mt-1">
                      {payment.provider} ·{" "}
                      {payment.paymentMethod ?? "Unavailable"}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-muted-foreground text-xs">Transaction</p>
                    <p className="mt-1 font-mono text-xs break-all">
                      {payment.transactionId}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-muted-foreground text-xs">Date</p>
                    <p className="mt-1">
                      {formatPaymentDate(
                        payment.verifiedAt ?? payment.createdAt,
                      )}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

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
