"use client";

import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, CircleAlert, CreditCard, Store } from "lucide-react";
import { SectionHeader } from "@/components/layout/containers";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBdt } from "@/features/bookings/api";
import { cn } from "@/lib/utils";
import { fetchManagerOverview } from "./api";

const chartColors = [
  "var(--brand-forest)",
  "var(--brand-gold)",
  "var(--brand-burgundy)",
  "var(--brand-forest-soft)",
  "var(--muted-foreground)",
  "var(--secondary)",
  "var(--accent)",
];

function monthLabel(value: string) {
  const date = new Date(`${value}-01T00:00:00.000Z`);
  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="text-muted-foreground flex h-64 items-center justify-center px-6 text-center text-sm">
      {message}
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  href,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  href?: string;
}) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span className="bg-brand-forest-soft text-brand-forest flex size-9 shrink-0 items-center justify-center rounded-full">
          {icon}
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-muted-foreground mt-1 text-xs">{detail}</p>
    </>
  );
  const className =
    "border-border bg-card block rounded-2xl border p-5 transition-colors";

  return href ? (
    <Link href={href} className={cn(className, "hover:bg-muted/40")}>
      {content}
    </Link>
  ) : (
    <article className={className}>{content}</article>
  );
}

export function ManagerOverview() {
  const overviewQuery = useQuery({
    queryKey: ["manager-overview"],
    queryFn: ({ signal }) => fetchManagerOverview(signal),
  });
  const overview = overviewQuery.data;

  return (
    <section>
      <SectionHeader
        eyebrow="Catering business"
        title="Your business at a glance"
        description="A single view of packages, event commitments, and verified payment performance."
        action={
          <Link href="/dashboard/manager/bookings" className={buttonVariants()}>
            Booking requests <ArrowUpRight aria-hidden="true" />
          </Link>
        }
      />

      {overviewQuery.isPending ? (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          role="status"
          aria-label="Loading business overview"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton className="h-32 rounded-2xl" key={index} />
          ))}
        </div>
      ) : overviewQuery.isError || !overview ? (
        <ErrorState
          title="Business overview could not be loaded"
          description={
            overviewQuery.error?.message ??
            "The analytics service did not return an overview."
          }
          action={
            <Button
              variant="outline"
              onClick={() => void overviewQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <MetricCard
              label="Catering packages"
              value={String(overview.totalPackages)}
              detail="Active and draft packages"
              icon={<Store aria-hidden="true" />}
              href="/dashboard/manager/packages"
            />
            <MetricCard
              label="Booking requests"
              value={String(overview.totalBookingRequests)}
              detail="All requests assigned to your business"
              icon={<CircleAlert aria-hidden="true" />}
              href="/dashboard/manager/bookings"
            />
            <MetricCard
              label="Confirmed bookings"
              value={String(overview.confirmedBookings)}
              detail="Accepted and awaiting event preparation"
              icon={<CreditCard aria-hidden="true" />}
              href="/dashboard/manager/events"
            />
            <MetricCard
              label="Completed events"
              value={String(overview.completedEvents)}
              detail="Events moved through completion"
              icon={<CircleAlert aria-hidden="true" />}
              href="/dashboard/manager/events"
            />
            <MetricCard
              label="Revenue received"
              value={formatBdt(overview.totalRevenueReceived)}
              detail="Verified and net of refunds"
              icon={<CreditCard aria-hidden="true" />}
              href="/dashboard/manager/payments"
            />
            <MetricCard
              label="Completed · awaiting payment"
              value={String(overview.completedEventsAwaitingPayment)}
              detail="Completed bookings still Unpaid"
              icon={<CircleAlert aria-hidden="true" />}
              href="/dashboard/manager/events"
            />
          </div>

          <section className="mt-8">
            <div className="mb-4">
              <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
                Transaction health
              </p>
              <h2 className="font-display mt-2 text-2xl">
                Revenue is not the same as payment attempts
              </h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <TransactionMetric
                label="Successful transactions"
                count={overview.successfulTransactions.count}
                amount={overview.successfulTransactions.amount}
                detail="Only verified Paid records count as revenue."
              />
              <TransactionMetric
                label="Pending payments"
                count={overview.pendingPayments.count}
                amount={overview.pendingPayments.amount}
                detail="Initiated or awaiting server verification."
              />
              <TransactionMetric
                label="Failed / expired transactions"
                count={overview.failedTransactions.count}
                amount={overview.failedTransactions.amount}
                detail="Never included in revenue received."
              />
              <TransactionMetric
                label="Refunded transactions"
                count={overview.refundedTransactions.count}
                amount={overview.refundedTransactions.amount}
                detail="Subtracted from gross exactly once."
              />
            </div>
            <p className="text-muted-foreground mt-4 text-sm">
              Gross collected {formatBdt(overview.grossCollected)} · Net revenue{" "}
              {formatBdt(overview.netRevenueReceived)} · Completed event value{" "}
              {formatBdt(overview.completedBookingAmount)} (contracted, not yet
              money)
            </p>
          </section>

          <section className="mt-10">
            <div className="mb-5">
              <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
                Business analytics
              </p>
              <h2 className="font-display mt-2 text-2xl">
                Trends from your real activity
              </h2>
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              <ChartPanel
                title="Monthly verified revenue"
                summary={overview.monthlyRevenue
                  .map(
                    (entry) =>
                      `${monthLabel(entry.month)} ${formatBdt(entry.amount)}`,
                  )
                  .join("; ")}
              >
                {overview.monthlyRevenue.length === 0 ? (
                  <ChartEmpty message="Verified revenue will appear when customer payments have been recorded." />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart
                      data={overview.monthlyRevenue.map((entry) => ({
                        month: entry.month,
                        amount: Number(entry.amount),
                      }))}
                      margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        tickFormatter={monthLabel}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tickFormatter={(value: number) =>
                          `${Math.round(value / 1000)}k`
                        }
                        tickLine={false}
                        axisLine={false}
                        width={52}
                      />
                      <Tooltip
                        formatter={(value) => [
                          formatBdt(String(value ?? "0")),
                          "Verified revenue",
                        ]}
                        labelFormatter={(value) => monthLabel(String(value))}
                      />
                      <Area
                        type="monotone"
                        dataKey="amount"
                        name="Revenue"
                        stroke="var(--brand-forest)"
                        fill="var(--brand-forest-soft)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </ChartPanel>

              <ChartPanel
                title="Booking requests by month"
                summary={overview.bookingTrends
                  .map(
                    (entry) =>
                      `${monthLabel(entry.month)}: ${entry.count} ${
                        entry.count === 1 ? "request" : "requests"
                      }`,
                  )
                  .join("; ")}
              >
                {overview.bookingTrends.length === 0 ? (
                  <ChartEmpty message="Booking trends will appear after your first customer request." />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={overview.bookingTrends}
                      margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        tickFormatter={monthLabel}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                        width={34}
                      />
                      <Tooltip
                        labelFormatter={(value) => monthLabel(String(value))}
                      />
                      <Bar
                        dataKey="count"
                        name="Booking requests"
                        fill="var(--brand-forest)"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartPanel>

              <ChartPanel
                title="Booking status distribution"
                summary={overview.bookingStatusDistribution
                  .map((entry) => `${entry.status}: ${entry.count}`)
                  .join("; ")}
              >
                {overview.bookingStatusDistribution.length === 0 ? (
                  <ChartEmpty message="Status distribution will appear when bookings are assigned to your business." />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie
                        data={overview.bookingStatusDistribution.map(
                          ({ status, count }) => ({
                            name: status,
                            value: count,
                          }),
                        )}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={90}
                        paddingAngle={3}
                      >
                        {overview.bookingStatusDistribution.map(
                          (entry, index) => (
                            <Cell
                              key={entry.status}
                              fill={chartColors[index % chartColors.length]}
                            />
                          ),
                        )}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </ChartPanel>

              <ChartPanel
                title="Popular packages"
                summary={overview.popularPackages
                  .map(
                    (entry) =>
                      `${entry.name}: ${entry.bookings} ${
                        entry.bookings === 1 ? "booking" : "bookings"
                      }`,
                  )
                  .join("; ")}
              >
                {overview.popularPackages.length === 0 ? (
                  <ChartEmpty message="Popular packages will appear after customers submit booking requests." />
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart
                      data={overview.popularPackages}
                      layout="vertical"
                      margin={{ top: 5, right: 12, left: 8, bottom: 5 }}
                    >
                      <CartesianGrid
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={120}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip />
                      <Bar
                        dataKey="bookings"
                        name="Bookings"
                        fill="var(--brand-gold)"
                        radius={[0, 5, 5, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartPanel>
            </div>
          </section>
        </>
      )}
    </section>
  );
}

function TransactionMetric({
  label,
  count,
  amount,
  detail,
}: {
  label: string;
  count: number;
  amount: string;
  detail: string;
}) {
  return (
    <article className="border-border bg-card rounded-2xl border p-5">
      <p className="text-muted-foreground text-sm">{label}</p>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-2xl font-semibold">{count}</p>
        <p className="font-medium">{formatBdt(amount)}</p>
      </div>
      <p className="text-muted-foreground mt-2 text-xs leading-5">{detail}</p>
    </article>
  );
}

function ChartPanel({
  title,
  summary,
  children,
}: {
  title: string;
  summary?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border bg-card min-w-0 rounded-2xl border p-4 sm:p-5">
      <h3 className="font-medium">{title}</h3>
      <div
        className="mt-4 h-64 w-full"
        role="img"
        aria-label={summary ? `${title} chart. ${summary}` : `${title} chart`}
      >
        {children}
      </div>
    </section>
  );
}
