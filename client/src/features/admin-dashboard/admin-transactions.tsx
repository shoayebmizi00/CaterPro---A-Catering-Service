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
import { fetchAdminPayments } from "./api";

const statusOptions: Array<{ value: string; label: string }> = [
  { value: "Paid", label: "Successful" },
  { value: "PendingVerification", label: "Pending" },
  { value: "Failed", label: "Failed" },
  { value: "Refunded", label: "Refunded" },
  { value: "Initiated", label: "Initiated" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "Expired", label: "Expired" },
];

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

function dayStart(date: string) {
  return `${date}T00:00:00.000+06:00`;
}

function dayEnd(date: string) {
  return `${date}T23:59:59.999+06:00`;
}

export function AdminTransactions() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const paymentsQuery = useQuery({
    queryKey: ["admin-transactions", page, search, paymentStatus, from, to],
    queryFn: ({ signal }) =>
      fetchAdminPayments({
        page,
        q: search,
        paymentStatus,
        from: from ? dayStart(from) : undefined,
        to: to ? dayEnd(to) : undefined,
        signal,
      }),
  });

  const payments = paymentsQuery.data?.data ?? [];
  const meta = paymentsQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const total = typeof meta?.total === "number" ? meta.total : payments.length;

  return (
    <section>
      <SectionHeader
        eyebrow="Financial oversight"
        title="Transactions"
        description="Inspect every gateway transaction with its customer, manager, and booking context. Status comes from the payment provider — there is no manual “mark as paid” control."
        action={<Badge variant="secondary">Provider status only</Badge>}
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
            placeholder="Transaction ID, customer, manager"
            aria-label="Search transactions"
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Status</span>
          <NativeSelect
            value={paymentStatus}
            onChange={(event) => {
              setPage(1);
              setPaymentStatus(event.target.value);
            }}
            aria-label="Filter transactions by status"
          >
            <option value="all">All statuses</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">From</span>
          <Input
            type="date"
            value={from}
            aria-label="Transaction date from"
            onChange={(event) => {
              setPage(1);
              setFrom(event.target.value);
            }}
          />
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">To</span>
          <Input
            type="date"
            value={to}
            aria-label="Transaction date to"
            onChange={(event) => {
              setPage(1);
              setTo(event.target.value);
            }}
          />
        </label>
      </div>

      <p className="text-muted-foreground mb-4 text-sm" aria-live="polite">
        {total} {total === 1 ? "transaction" : "transactions"}
      </p>

      {paymentsQuery.isPending ? (
        <div
          className="space-y-3"
          role="status"
          aria-label="Loading transactions"
        >
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-24 w-full rounded-2xl" key={item} />
          ))}
        </div>
      ) : paymentsQuery.isError ? (
        <ErrorState
          title="Transactions could not be loaded"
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
          title="No transactions found"
          description="Try another transaction ID, counterparty, status, or date range."
        />
      ) : (
        <>
          <div className="border-border bg-card hidden overflow-hidden rounded-2xl border md:block">
            <div
              role="region"
              aria-label="Transactions table"
              tabIndex={0}
              className="focus-visible:ring-ring overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-muted/70 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Transaction
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Customer
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Manager
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Amount
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Provider
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Status
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {payments.map((payment) => (
                    <tr key={payment.id} className="bg-card">
                      <td className="px-4 py-4">
                        <Link
                          href={`/dashboard/admin/transactions/${payment.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {payment.transactionId}
                        </Link>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {payment.bookingReference}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <Link
                          href={`/dashboard/admin/customers/${payment.customer?.id ?? ""}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {payment.customer?.name ?? "Unknown"}
                        </Link>
                        <p className="text-muted-foreground mt-1 text-xs break-all">
                          {payment.customer?.email ?? ""}
                        </p>
                      </td>
                      <td className="text-muted-foreground px-4 py-4">
                        {payment.manager?.businessName ||
                          payment.manager?.name ||
                          "—"}
                      </td>
                      <td className="px-4 py-4">{formatBdt(payment.amount)}</td>
                      <td className="px-4 py-4">
                        {payment.provider}
                        <p className="text-muted-foreground mt-1 text-xs">
                          {payment.paymentMethod ?? "Method unavailable"}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <Badge variant={statusVariant(payment.paymentStatus)}>
                          {payment.paymentStatus}
                        </Badge>
                        {payment.verified && (
                          <p className="text-muted-foreground mt-1 text-xs">
                            verified {formatDate(payment.verifiedAt)}
                          </p>
                        )}
                      </td>
                      <td className="text-muted-foreground px-4 py-4 text-xs">
                        {formatDate(payment.createdAt, true)}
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
                    <Link
                      href={`/dashboard/admin/transactions/${payment.id}`}
                      className="font-mono text-xs break-all underline-offset-4 hover:underline"
                    >
                      {payment.transactionId}
                    </Link>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {payment.bookingReference}
                    </p>
                  </div>
                  <Badge variant={statusVariant(payment.paymentStatus)}>
                    {payment.paymentStatus}
                  </Badge>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0">
                    <dt className="text-muted-foreground text-xs">Customer</dt>
                    <dd className="mt-1 font-medium break-words">
                      {payment.customer?.id ? (
                        <Link
                          href={`/dashboard/admin/customers/${payment.customer.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {payment.customer.name}
                        </Link>
                      ) : (
                        "Unknown"
                      )}
                    </dd>
                    {payment.customer?.email && (
                      <dd className="text-muted-foreground text-xs break-all">
                        {payment.customer.email}
                      </dd>
                    )}
                  </div>
                  <div className="min-w-0">
                    <dt className="text-muted-foreground text-xs">Manager</dt>
                    <dd className="mt-1 break-words">
                      {payment.manager?.businessName ||
                        payment.manager?.name ||
                        "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Amount</dt>
                    <dd className="mt-1 font-semibold">
                      {formatBdt(payment.amount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      Provider / method
                    </dt>
                    <dd className="mt-1">
                      {payment.provider} ·{" "}
                      {payment.paymentMethod ?? "Method unavailable"}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground text-xs">
                      {payment.verified && payment.verifiedAt
                        ? `Verified ${formatDate(payment.verifiedAt)}`
                        : "Created"}
                    </dt>
                    <dd className="mt-1 text-xs">
                      {formatDate(payment.createdAt, true)}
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
                label="Transaction pages"
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
