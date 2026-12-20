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
import { Activity, ArrowUpRight, CircleAlert, Users } from "lucide-react";
import { SectionHeader } from "@/components/layout/containers";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBdt } from "@/features/bookings/api";
import { cn } from "@/lib/utils";
import { fetchAdminOverview } from "./api";

const chartColors = [
  "var(--brand-forest)",
  "var(--brand-gold)",
  "var(--brand-burgundy)",
  "var(--chart-4)",
  "var(--chart-5)",
];

const activityLabels: Record<string, string> = {
  USER_ROLE_CHANGED: "Changed an account role",
  USER_STATUS_CHANGED: "Changed account status",
  MANAGER_ACCOUNT_APPROVED: "Approved a Manager account",
  MANAGER_ACCOUNT_CREATED: "Created a Manager account",
  CATEGORY_CREATED: "Created a category",
  CATEGORY_UPDATED: "Updated a category",
  CATEGORY_DEACTIVATED: "Deactivated a category",
  PACKAGE_MODERATION_CHANGED: "Moderated a package",
  BOOKING_INVESTIGATION_RECORDED: "Recorded a booking investigation",
  PAYMENT_INVESTIGATION_RECORDED: "Recorded a transaction investigation",
};

function monthLabel(value: string) {
  const date = new Date(`${value}-01T00:00:00.000Z`);
  return new Intl.DateTimeFormat("en", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

function formatActivityDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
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
  href: string;
}) {
  return (
    <Link
      href={href}
      className="border-border bg-card hover:bg-muted/40 block rounded-2xl border p-5 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted-foreground text-sm">{label}</p>
        <span className="bg-brand-forest-soft text-brand-forest flex size-9 items-center justify-center rounded-full">
          {icon}
        </span>
      </div>
      <p className="mt-4 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-muted-foreground mt-1 text-xs">{detail}</p>
    </Link>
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

function ChartEmpty({ children }: { children: string }) {
  return (
    <div className="text-muted-foreground flex h-64 items-center justify-center px-6 text-center text-sm">
      {children}
    </div>
  );
}

function FinancialStat({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="border-border rounded-xl border p-4">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tracking-tight">{value}</dd>
      <dd className="text-muted-foreground mt-0.5 text-xs leading-5">
        {detail}
      </dd>
    </div>
  );
}

export function AdminOverview() {
  const analyticsQuery = useQuery({
    queryKey: ["admin-overview"],
    queryFn: ({ signal }) => fetchAdminOverview(signal),
  });
  const overview = analyticsQuery.data;

  return (
    <section>
      <SectionHeader
        eyebrow="Platform overview"
        title="CaterPro at a glance"
        description="Live platform activity and verified financial outcomes, aggregated from persisted records."
        action={
          <Link
            href="/dashboard/admin/bookings"
            className={buttonVariants({ variant: "outline" })}
          >
            View all bookings <ArrowUpRight aria-hidden="true" />
          </Link>
        }
      />
      {analyticsQuery.isPending ? (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          role="status"
          aria-label="Loading platform overview"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton className="h-32 rounded-2xl" key={index} />
          ))}
        </div>
      ) : analyticsQuery.isError || !overview ? (
        <ErrorState
          title="Platform overview could not be loaded"
          description={
            analyticsQuery.error?.message ??
            "The analytics service did not return platform statistics."
          }
          action={
            <Button
              variant="outline"
              onClick={() => void analyticsQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <MetricCard
              label="Registered customers"
              value={String(overview.totalCustomers)}
              detail="Customer accounts"
              href="/dashboard/admin/customers"
              icon={<Users aria-hidden="true" />}
            />
            <MetricCard
              label="Catering managers"
              value={String(overview.totalManagers)}
              detail="Manager accounts"
              href="/dashboard/admin/managers"
              icon={<Users aria-hidden="true" />}
            />
            <MetricCard
              label="Catering packages"
              value={String(overview.totalPackages)}
              detail="All package lifecycle states"
              href="/dashboard/admin/packages"
              icon={<Activity aria-hidden="true" />}
            />
            <MetricCard
              label="Bookings"
              value={String(overview.totalBookings)}
              detail="All customer booking requests"
              href="/dashboard/admin/bookings"
              icon={<CircleAlert aria-hidden="true" />}
            />
            <MetricCard
              label="Completed events"
              value={String(overview.completedEvents)}
              detail="Workflow completed by managers"
              href="/dashboard/admin/bookings?bookingStatus=Completed"
              icon={<Activity aria-hidden="true" />}
            />
            <MetricCard
              label="Revenue received"
              value={formatBdt(overview.totalRevenueReceived)}
              detail="Verified and net of refunds"
              href="/dashboard/admin/transactions?paymentStatus=Paid"
              icon={<Activity aria-hidden="true" />}
            />
          </div>

          <div className="border-border bg-card mt-4 rounded-2xl border p-5">
            <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
              Financial health
            </p>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <FinancialStat
                label="Gross collected"
                value={formatBdt(overview.grossCollected)}
                detail="Every verified capture, before refunds"
              />
              <FinancialStat
                label="Refunded"
                value={formatBdt(overview.refundedTransactions.amount)}
                detail={`${overview.refundedTransactions.count} refunded transactions`}
              />
              <FinancialStat
                label="Pending payments"
                value={formatBdt(overview.pendingPayments.amount)}
                detail={`${overview.pendingPayments.count} awaiting verification`}
              />
              <FinancialStat
                label="Failed / expired"
                value={formatBdt(overview.failedTransactions.amount)}
                detail={`${overview.failedTransactions.count} never counted as revenue`}
              />
            </dl>
            <p className="text-muted-foreground mt-4 text-sm">
              Completed event value {formatBdt(overview.completedBookingAmount)}{" "}
              is contracted work, not money received · Successful captures{" "}
              {overview.successfulTransactions.count} totalling{" "}
              {formatBdt(overview.successfulTransactions.amount)}
            </p>
          </div>

          <section className="mt-10">
            <div className="mb-5">
              <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
                Platform analytics
              </p>
              <h2 className="font-display mt-2 text-2xl">
                Trends from real activity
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
                  <ChartEmpty>
                    Verified revenue will appear when gateway transactions are
                    recorded.
                  </ChartEmpty>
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
                        stroke="var(--brand-forest)"
                        fill="var(--brand-forest-soft)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </ChartPanel>
              <ChartPanel
                title="Booking trends"
                summary={overview.bookingTrends
                  .map(
                    (entry) =>
                      `${monthLabel(entry.month)}: ${entry.count} ${
                        entry.count === 1 ? "booking" : "bookings"
                      }`,
                  )
                  .join("; ")}
              >
                {overview.bookingTrends.length === 0 ? (
                  <ChartEmpty>
                    Booking trend data will appear after the first customer
                    request.
                  </ChartEmpty>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={overview.bookingTrends}>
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
                        width={36}
                      />
                      <Tooltip
                        labelFormatter={(value) => monthLabel(String(value))}
                      />
                      <Bar
                        dataKey="count"
                        name="Bookings"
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
                  <ChartEmpty>
                    Status distribution will appear after bookings are created.
                  </ChartEmpty>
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
                title="Payment status distribution"
                summary={overview.paymentStatusDistribution
                  .map((entry) => `${entry.status}: ${entry.count}`)
                  .join("; ")}
              >
                {overview.paymentStatusDistribution.length === 0 ? (
                  <ChartEmpty>
                    Payment status breakdown will appear after the first gateway
                    transaction.
                  </ChartEmpty>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie
                        data={overview.paymentStatusDistribution.map(
                          (entry) => ({
                            name: entry.status,
                            value: entry.count,
                            amount: entry.amount,
                          }),
                        )}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={90}
                        paddingAngle={3}
                      >
                        {overview.paymentStatusDistribution.map(
                          (entry, index) => (
                            <Cell
                              key={entry.status}
                              fill={chartColors[index % chartColors.length]}
                            />
                          ),
                        )}
                      </Pie>
                      <Tooltip
                        formatter={(value, _name, item) => [
                          `${value} · ${formatBdt(
                            String(item?.payload?.amount ?? "0"),
                          )}`,
                          "Transactions",
                        ]}
                      />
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
                  <ChartEmpty>
                    Package popularity will appear after booking requests.
                  </ChartEmpty>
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

          <section className="mt-10">
            <SectionHeader
              eyebrow="Audit trail"
              title="Recent platform activity"
              description="Recorded administrative changes and investigation notes."
              className="mb-5"
              action={
                <Link
                  href="/dashboard/admin/settings"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                  )}
                >
                  Admin controls
                </Link>
              }
            />
            {overview.recentActivity.length === 0 ? (
              <div className="border-border text-muted-foreground rounded-2xl border border-dashed px-5 py-10 text-center text-sm">
                No administrative activity has been recorded yet.
              </div>
            ) : (
              <ol className="border-border divide-border divide-y rounded-2xl border">
                {overview.recentActivity.map((activity) => (
                  <li
                    key={activity.id}
                    className="bg-card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">
                        {activityLabels[activity.action] ??
                          activity.action.replaceAll("_", " ").toLowerCase()}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {activity.resourceType}
                        {activity.resourceId
                          ? ` · ${activity.resourceId.slice(-8)}`
                          : ""}
                        {activity.actorName
                          ? ` · by ${activity.actorName}`
                          : ""}
                      </p>
                    </div>
                    <time className="text-muted-foreground shrink-0 text-xs">
                      {formatActivityDate(activity.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </section>
  );
}
