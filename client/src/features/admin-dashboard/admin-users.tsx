"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, ShieldCheck, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  approveAdminManager,
  fetchAdminUsers,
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

export function AdminUsers({
  role,
}: {
  role: "manager" | "customer";
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<
    Record<string, AdminUserRole>
  >({});
  const [action, setAction] = useState<{
    user: AdminUser;
    type: "role" | "status";
    role?: AdminUserRole;
    status?: "active" | "inactive";
  } | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const usersQuery = useQuery({
    queryKey: ["admin-users", role, page, status, search],
    queryFn: ({ signal }) =>
      fetchAdminUsers({
        role,
        page,
        status,
        q: search,
        signal,
      }),
  });
  const changeMutation = useMutation({
    mutationFn: async (target: NonNullable<typeof action>) => {
      if (target.type === "status" && target.status) {
        return updateAdminUserStatus(target.user.id, target.status);
      }
      if (target.role === "manager" && target.user.role === "customer") {
        return approveAdminManager(target.user.id);
      }
      if (target.role) return updateAdminUserRole(target.user.id, target.role);
      throw new Error("Choose a valid account change.");
    },
    onSuccess: async (user) => {
      toast.success(
        action?.type === "status"
          ? `Account ${user.status}.`
          : `Role updated to ${user.role}.`,
      );
      setAction(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const users = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;
  const totalPages =
    typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const total = typeof meta?.total === "number" ? meta.total : users.length;
  const isManagerList = role === "manager";

  return (
    <section>
      <SectionHeader
        eyebrow="Account administration"
        title={isManagerList ? "Catering Managers" : "Customers"}
        description={
          isManagerList
            ? "Review authorized manager accounts and manage access without deleting business history."
            : "Search customer accounts and promote only after confirming the requested role."
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
        <div className="relative sm:max-w-sm">
          <Search
            aria-hidden="true"
            className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by name or email"
            aria-label={`Search ${isManagerList ? "managers" : "customers"}`}
            className="pl-9"
          />
        </div>
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {total} {isManagerList ? "managers" : "customers"}
        </p>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Status</span>
          <select
            className="border-input bg-card h-11 min-w-36 rounded-xl border px-3 text-sm"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
            aria-label="Filter accounts by status"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="pending">Pending</option>
          </select>
        </label>
      </div>

      {usersQuery.isPending ? (
        <div className="space-y-3" role="status" aria-label="Loading accounts">
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-28 w-full rounded-2xl" key={item} />
          ))}
        </div>
      ) : usersQuery.isError ? (
        <ErrorState
          title="Accounts could not be loaded"
          description={usersQuery.error.message}
          action={
            <Button
              variant="outline"
              onClick={() => void usersQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : users.length === 0 ? (
        <EmptyState
          title={`No ${isManagerList ? "managers" : "customers"} found`}
          description="Try another search or account-status filter."
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="bg-muted/70 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Account
                    </th>
                    {isManagerList && (
                      <th className="px-4 py-3 font-medium" scope="col">
                        Business
                      </th>
                    )}
                    <th className="px-4 py-3 font-medium" scope="col">
                      Status
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Joined
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y bg-card">
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="px-4 py-4">
                        <Link
                          href={`/dashboard/admin/${isManagerList ? "managers" : "customers"}/${user.id}`}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {user.name}
                        </Link>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {user.email}
                        </p>
                      </td>
                      {isManagerList && (
                        <td className="px-4 py-4">
                          {user.businessProfile?.name ?? "Business profile not set"}
                        </td>
                      )}
                      <td className="px-4 py-4">
                        <Badge variant={statusVariant(user.status)}>
                          {user.status}
                        </Badge>
                      </td>
                      <td className="text-muted-foreground px-4 py-4 text-xs">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="px-4 py-4">
                        {isManagerList ? (
                          <Button
                            size="sm"
                            variant={
                              user.status === "active" ? "outline" : "default"
                            }
                            onClick={() =>
                              setAction({
                                user,
                                type: "status",
                                status:
                                  user.status === "active"
                                    ? "inactive"
                                    : "active",
                              })
                            }
                          >
                            {user.status === "active" ? "Deactivate" : "Activate"}
                          </Button>
                        ) : (
                          <RoleControl
                            user={user}
                            value={selectedRoles[user.id] ?? user.role}
                            onChange={(nextRole) =>
                              setSelectedRoles((current) => ({
                                ...current,
                                [user.id]: nextRole,
                              }))
                            }
                            onApply={(nextRole) =>
                              setAction({
                                user,
                                type: "role",
                                role: nextRole,
                              })
                            }
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ul className="space-y-3 md:hidden">
            {users.map((user) => (
              <li
                key={user.id}
                className="border-border bg-card rounded-2xl border p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/admin/${isManagerList ? "managers" : "customers"}/${user.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {user.name}
                    </Link>
                    <p className="text-muted-foreground mt-1 break-all text-xs">
                      {user.email}
                    </p>
                  </div>
                  <Badge variant={statusVariant(user.status)}>
                    {user.status}
                  </Badge>
                </div>
                {isManagerList && (
                  <p className="text-muted-foreground mt-3 text-sm">
                    {user.businessProfile?.name ?? "Business profile not set"}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-muted-foreground text-xs">
                    Joined {formatDate(user.createdAt)}
                  </p>
                  {isManagerList ? (
                    <Button
                      size="sm"
                      variant={user.status === "active" ? "outline" : "default"}
                      onClick={() =>
                        setAction({
                          user,
                          type: "status",
                          status:
                            user.status === "active" ? "inactive" : "active",
                        })
                      }
                    >
                      {user.status === "active" ? "Deactivate" : "Activate"}
                    </Button>
                  ) : (
                    <RoleControl
                      user={user}
                      value={selectedRoles[user.id] ?? user.role}
                      onChange={(nextRole) =>
                        setSelectedRoles((current) => ({
                          ...current,
                          [user.id]: nextRole,
                        }))
                      }
                      onApply={(nextRole) =>
                        setAction({ user, type: "role", role: nextRole })
                      }
                    />
                  )}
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
                label="Account pages"
              />
            </div>
          )}
        </>
      )}

      <ConfirmationDialog
        open={Boolean(action)}
        onOpenChange={(open) => {
          if (!open) setAction(null);
        }}
        title={
          action?.type === "status"
            ? `${action.status === "active" ? "Activate" : "Deactivate"} ${action.user.name}?`
            : `Change ${action?.user.name}'s role?`
        }
        description={
          action?.type === "status"
            ? action.status === "inactive"
              ? "This prevents the account from using protected APIs. Existing bookings and records remain intact."
              : "This restores the account's access according to its current role."
            : action?.role === "admin"
              ? "Granting Admin access allows platform-wide account, package, booking, and transaction administration. Confirm this change only if authorized."
              : "This role change is recorded in the administrative audit trail. The account will not be given access to another user's data."
        }
        confirmLabel={changeMutation.isPending ? "Saving…" : "Confirm change"}
        confirmDisabled={changeMutation.isPending || !action}
        destructive={
          action?.type === "status"
            ? action.status === "inactive"
            : action?.role === "admin"
        }
        onConfirm={() => {
          if (action) changeMutation.mutate(action);
        }}
      />
    </section>
  );
}

function RoleControl({
  user,
  value,
  onChange,
  onApply,
}: {
  user: AdminUser;
  value: AdminUserRole;
  onChange: (role: AdminUserRole) => void;
  onApply: (role: AdminUserRole) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`role-${user.id}`}>
        New role for {user.name}
      </label>
      <select
        id={`role-${user.id}`}
        className="border-input bg-card h-9 rounded-lg border px-2 text-xs"
        value={value}
        onChange={(event) => onChange(event.target.value as AdminUserRole)}
      >
        <option value="customer">Customer</option>
        <option value="manager">Manager</option>
        <option value="admin">Admin</option>
      </select>
      <Button
        size="sm"
        variant="outline"
        disabled={value === user.role}
        onClick={() => onApply(value)}
      >
        Apply
      </Button>
    </div>
  );
}

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium" }).format(
    new Date(value),
  );
}
