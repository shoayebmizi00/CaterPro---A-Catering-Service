"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBdt } from "@/features/bookings/api";
import {
  approveAdminManager,
  fetchAdminUser,
  updateAdminUserRole,
  updateAdminUserStatus,
  type AdminUser,
} from "./api";

type AdminUserRole = AdminUser["role"];

function statusVariant(status: string) {
  if (status === "active") return "default";
  if (status === "inactive") return "destructive";
  return "secondary";
}

function roleVariant(role: string) {
  if (role === "admin") return "destructive";
  if (role === "manager") return "secondary";
  return "outline";
}

function formatDate(value: string | null, withTime = false) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(new Date(value));
}

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "CP"
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="border-border border-b py-3 last:border-0">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-1 text-sm">{value}</dd>
    </div>
  );
}

export function AdminUserDetail({
  userId,
  expectedRole,
}: {
  userId: string;
  expectedRole: "manager" | "customer";
}) {
  const queryClient = useQueryClient();
  const [roleDraft, setRoleDraft] = useState<{
    userId: string;
    role: AdminUserRole;
  } | null>(null);
  const [dialog, setDialog] = useState<
    | { type: "role"; role: AdminUserRole }
    | { type: "status"; status: "active" | "inactive" }
    | null
  >(null);

  const userQuery = useQuery({
    queryKey: ["admin-user", userId],
    queryFn: ({ signal }) => fetchAdminUser(userId, signal),
  });

  const changeMutation = useMutation({
    mutationFn: async (target: NonNullable<typeof dialog>) => {
      if (target.type === "status") {
        return updateAdminUserStatus(userId, target.status);
      }
      if (target.role === "manager" && user?.role === "customer") {
        return approveAdminManager(userId);
      }
      return updateAdminUserRole(userId, target.role);
    },
    onSuccess: async (user) => {
      toast.success(
        dialog?.type === "status"
          ? `Account ${user.status}.`
          : `Role updated to ${user.role}.`,
      );
      setDialog(null);
      setRoleDraft(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-user", userId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const user = userQuery.data;
  const nextRole =
    user && roleDraft && roleDraft.userId === user.id
      ? roleDraft.role
      : (user?.role ?? "customer");

  if (userQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading account">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (userQuery.isError || !user) {
    return (
      <ErrorState
        title="Account could not be loaded"
        description={userQuery.error?.message ?? "The account was not found."}
        action={
          <Button variant="outline" onClick={() => void userQuery.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }

  const isManager = expectedRole === "manager";
  const showsManagerData = user.role === "manager";
  const isInactive = user.status === "inactive";

  return (
    <section>
      <Link
        href={
          isManager ? "/dashboard/admin/managers" : "/dashboard/admin/customers"
        }
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to {isManager ? "managers" : "customers"}
      </Link>

      <SectionHeader
        eyebrow={`${user.role} account`}
        title={user.name}
        description={user.email}
        className="mt-6"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={roleVariant(user.role)}>{user.role}</Badge>
            <Badge variant={statusVariant(user.status)}>{user.status}</Badge>
          </div>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <Avatar size="lg" className="size-14">
                {user.image && (
                  <AvatarImage
                    src={user.image}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                )}
                <AvatarFallback>{initials(user.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-medium">{user.name}</p>
                <p className="text-muted-foreground truncate text-sm">
                  {user.email}
                </p>
              </div>
            </div>

            <dl className="mt-4">
              <DetailRow label="Phone" value={user.phone || "Not provided"} />
              <DetailRow
                label="Role"
                value={<span className="capitalize">{user.role}</span>}
              />
              <DetailRow
                label="Status"
                value={<span className="capitalize">{user.status}</span>}
              />
              <DetailRow
                label="Joined"
                value={formatDate(user.createdAt, true)}
              />
              <DetailRow
                label="Last updated"
                value={formatDate(user.updatedAt, true)}
              />
            </dl>
          </div>

          {showsManagerData && (
            <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
              <h3 className="font-medium">Business profile</h3>
              {user.businessProfile ? (
                <dl className="mt-2">
                  <DetailRow
                    label="Business name"
                    value={user.businessProfile.name || "Not set"}
                  />
                  <DetailRow
                    label="Description"
                    value={user.businessProfile.description || "Not provided"}
                  />
                  <DetailRow
                    label="Contact number"
                    value={user.businessProfile.contactNumber || "Not provided"}
                  />
                  <DetailRow
                    label="Address"
                    value={
                      user.businessProfile.address
                        ? `${user.businessProfile.address.addressLine}, ${user.businessProfile.address.city} ${user.businessProfile.address.postalCode}, ${user.businessProfile.address.country}`
                        : "Not provided"
                    }
                  />
                </dl>
              ) : (
                <p className="text-muted-foreground mt-2 text-sm">
                  This manager has not completed a business profile yet.
                </p>
              )}
            </div>
          )}

          {showsManagerData && (
            <div className="border-border bg-card overflow-hidden rounded-2xl border">
              <div className="border-border border-b px-5 py-4">
                <h3 className="font-medium">Associated packages</h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  Up to 10 most recently updated packages.
                </p>
              </div>
              {user.associatedPackages?.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Package</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Price per person</TableHead>
                      <TableHead>Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {user.associatedPackages.map((pkg) => (
                      <TableRow key={pkg.id}>
                        <TableCell>
                          <Link
                            href={`/dashboard/admin/packages/${pkg.id}`}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {pkg.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {pkg.publicationStatus}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatBdt(pkg.pricePerPerson)}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                          {formatDate(pkg.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-muted-foreground px-5 py-6 text-sm">
                  No packages are associated with this manager.
                </p>
              )}
            </div>
          )}

          <div className="border-border bg-card overflow-hidden rounded-2xl border">
            <div className="border-border flex items-center justify-between gap-3 border-b px-5 py-4">
              <div>
                <h3 className="font-medium">Associated bookings</h3>
                <p className="text-muted-foreground mt-1 text-xs">
                  {user.associatedBookingCount ?? 0} total booking
                  {(user.associatedBookingCount ?? 0) === 1 ? "" : "s"} · most
                  recent 10 shown
                </p>
              </div>
              <Link
                href="/dashboard/admin/bookings"
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                View all
              </Link>
            </div>
            {user.associatedBookings?.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead>Package</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Booking</TableHead>
                    <TableHead>Payment</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {user.associatedBookings.map((booking) => (
                    <TableRow key={booking.id}>
                      <TableCell>
                        <Link
                          href={`/dashboard/admin/bookings/${booking.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {booking.eventType}
                        </Link>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {formatDate(booking.eventDate)}
                        </p>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {booking.packageName}
                      </TableCell>
                      <TableCell>{formatBdt(booking.totalAmount)}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {booking.bookingStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            booking.paymentStatus === "Paid"
                              ? "default"
                              : booking.paymentStatus === "Failed"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {booking.paymentStatus}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-muted-foreground px-5 py-6 text-sm">
                No bookings are associated with this account.
              </p>
            )}
          </div>
        </div>

        <aside className="border-border bg-card space-y-4 rounded-2xl border p-5 sm:p-6">
          <div>
            <h3 className="font-medium">Account controls</h3>
            <p className="text-muted-foreground mt-1 text-xs leading-5">
              Every change is recorded in the administrative audit trail.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor={`role-${user.id}`}>
              Role
            </label>
            <select
              id={`role-${user.id}`}
              className="border-input bg-card h-11 w-full rounded-xl border px-3 text-sm"
              value={nextRole}
              onChange={(event) =>
                setRoleDraft({
                  userId: user.id,
                  role: event.target.value as AdminUserRole,
                })
              }
            >
              <option value="customer">Customer</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
            </select>
            <Button
              className="w-full"
              variant="outline"
              disabled={nextRole === user.role}
              onClick={() => setDialog({ type: "role", role: nextRole })}
            >
              Apply role change
            </Button>
          </div>

          <div className="border-border border-t pt-4">
            <Button
              className="w-full"
              variant={isInactive ? "default" : "outline"}
              onClick={() =>
                setDialog({
                  type: "status",
                  status: isInactive ? "active" : "inactive",
                })
              }
            >
              {isInactive ? "Reactivate account" : "Deactivate account"}
            </Button>
            <p className="text-muted-foreground mt-2 text-xs leading-5">
              Deactivation blocks access without deleting bookings, packages, or
              payment history.
            </p>
          </div>
        </aside>
      </div>

      <ConfirmationDialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        title={
          dialog?.type === "status"
            ? `${dialog.status === "active" ? "Reactivate" : "Deactivate"} ${user.name}?`
            : `Change ${user.name}'s role to ${dialog?.role}?`
        }
        description={
          dialog?.type === "status"
            ? dialog.status === "inactive"
              ? "This prevents the account from using protected APIs. Existing records remain intact."
              : "This restores the account's access according to its current role."
            : dialog?.role === "admin"
              ? "Granting Admin access allows platform-wide account, package, booking, and transaction administration. Confirm this change only if authorized."
              : "This role change is recorded in the administrative audit trail and does not expose another user's data."
        }
        confirmLabel={changeMutation.isPending ? "Saving…" : "Confirm change"}
        confirmDisabled={changeMutation.isPending || !dialog}
        destructive={
          dialog?.type === "status"
            ? dialog.status === "inactive"
            : dialog?.role === "admin"
        }
        onConfirm={() => {
          if (dialog) changeMutation.mutate(dialog);
        }}
      />
    </section>
  );
}
