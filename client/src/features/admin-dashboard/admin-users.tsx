"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  approveAdminManager,
  createAdminManager,
  fetchAdminUsers,
  reviewAdminManagerApplication,
  updateAdminUserRole,
  updateAdminUserStatus,
  type AdminUser,
} from "./api";

type AdminUserRole = AdminUser["role"];

const createManagerSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(12, "Use at least 12 characters.").max(128),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine(
      (value) => value === "" || /^[0-9+() -]{7,20}$/.test(value),
      "Enter a valid phone number.",
    ),
});

type CreateManagerValues = z.infer<typeof createManagerSchema>;

function statusVariant(status: string) {
  if (status === "active") return "default";
  if (status === "inactive") return "destructive";
  return "secondary";
}

export function AdminUsers({ role }: { role: "manager" | "customer" }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [applicationPage, setApplicationPage] = useState(1);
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
  const [applicationAction, setApplicationAction] = useState<{
    user: AdminUser;
    decision: "approved" | "rejected";
  } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const createForm = useForm<CreateManagerValues>({
    resolver: zodResolver(createManagerSchema),
    defaultValues: { name: "", email: "", password: "", phone: "" },
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateManagerValues) =>
      createAdminManager({
        name: values.name,
        email: values.email,
        password: values.password,
        phone: values.phone.trim() || undefined,
      }),
    onSuccess: async (user) => {
      toast.success(`Manager account created for ${user.name}.`);
      setCreateOpen(false);
      createForm.reset({ name: "", email: "", password: "", phone: "" });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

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
  const applicationsQuery = useQuery({
    queryKey: ["admin-manager-applications", applicationPage],
    queryFn: ({ signal }) =>
      fetchAdminUsers({
        managerApplicationStatus: "pending",
        page: applicationPage,
        limit: 10,
        signal,
      }),
    enabled: role === "manager",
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
  const applicationReviewMutation = useMutation({
    mutationFn: (target: NonNullable<typeof applicationAction>) =>
      reviewAdminManagerApplication(target.user.id, target.decision),
    onSuccess: async (_user, target) => {
      toast.success(
        target.decision === "approved"
          ? "Manager application approved."
          : "Manager application declined.",
      );
      setApplicationAction(null);
      setApplicationPage(1);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin-manager-applications"],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const users = usersQuery.data?.data ?? [];
  const applications = applicationsQuery.data?.data ?? [];
  const applicationMeta = applicationsQuery.data?.meta;
  const applicationTotalPages =
    typeof applicationMeta?.totalPages === "number"
      ? applicationMeta.totalPages
      : 1;
  const applicationTotal =
    typeof applicationMeta?.total === "number"
      ? applicationMeta.total
      : applications.length;
  const meta = usersQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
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
        action={
          isManagerList ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />
              New manager account
            </Button>
          ) : undefined
        }
      />

      {isManagerList && (
        <section
          aria-labelledby="manager-applications-title"
          className="border-border bg-card mb-8 rounded-2xl border p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-brand-gold text-xs font-semibold tracking-[0.16em] uppercase">
                Review queue
              </p>
              <h2
                id="manager-applications-title"
                className="font-display mt-2 text-2xl"
              >
                Manager applications
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Applicants retain Customer access until you approve them.
              </p>
            </div>
            {!applicationsQuery.isPending && !applicationsQuery.isError && (
              <Badge variant="secondary">{applicationTotal} pending</Badge>
            )}
          </div>

          {applicationsQuery.isPending ? (
            <div
              className="mt-5 space-y-3"
              role="status"
              aria-label="Loading manager applications"
            >
              {[0, 1].map((item) => (
                <Skeleton className="h-28 w-full rounded-xl" key={item} />
              ))}
            </div>
          ) : applicationsQuery.isError ? (
            <ErrorState
              title="Manager applications could not be loaded"
              description={applicationsQuery.error.message}
              action={
                <Button
                  variant="outline"
                  onClick={() => void applicationsQuery.refetch()}
                >
                  Try again
                </Button>
              }
            />
          ) : applications.length ? (
            <ul className="mt-5 space-y-3">
              {applications.map((applicant) => (
                <li
                  key={applicant.id}
                  className="border-border rounded-xl border p-4 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row">
                    <div className="min-w-0">
                      <p className="font-medium">{applicant.name}</p>
                      <p className="text-muted-foreground mt-1 text-sm break-all">
                        {applicant.email}
                      </p>
                      <p className="text-brand-gold mt-3 text-sm font-medium">
                        {applicant.managerApplication.businessName}
                      </p>
                      {applicant.managerApplication.message && (
                        <p className="text-muted-foreground mt-2 max-w-3xl text-sm leading-6">
                          {applicant.managerApplication.message}
                        </p>
                      )}
                      <p className="text-muted-foreground mt-3 text-xs">
                        Submitted{" "}
                        {formatDate(applicant.managerApplication.submittedAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-start gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          setApplicationAction({
                            user: applicant,
                            decision: "approved",
                          })
                        }
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setApplicationAction({
                            user: applicant,
                            decision: "rejected",
                          })
                        }
                      >
                        Decline
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              className="mt-5"
              title="No pending manager applications"
              description="New applications will appear here for review."
            />
          )}
          {applicationTotalPages > 1 && (
            <div className="mt-5">
              <Pagination
                currentPage={applicationPage}
                totalPages={applicationTotalPages}
                onPageChange={setApplicationPage}
                label="Manager application pages"
              />
            </div>
          )}
        </section>
      )}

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
          <NativeSelect
            className="w-auto min-w-36"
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
          </NativeSelect>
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
            <Button variant="outline" onClick={() => void usersQuery.refetch()}>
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
          <div className="border-border bg-card hidden overflow-hidden rounded-2xl border md:block">
            <div
              role="region"
              aria-label="Accounts table"
              tabIndex={0}
              className="focus-visible:ring-ring overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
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
                <tbody className="divide-border bg-card divide-y">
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
                          {user.businessProfile?.name ??
                            "Business profile not set"}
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
                            {user.status === "active"
                              ? "Deactivate"
                              : "Activate"}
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
                    <p className="text-muted-foreground mt-1 text-xs break-all">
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

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!open) setCreateOpen(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New manager account</DialogTitle>
            <DialogDescription>
              Creates an active Catering Manager with sign-in credentials. The
              owner completes the business profile and publishes packages after
              signing in.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={createForm.handleSubmit((values) =>
              createMutation.mutate(values),
            )}
          >
            <FormField
              id="manager-name"
              label="Full name"
              error={createForm.formState.errors.name?.message}
            >
              <Input
                id="manager-name"
                autoComplete="name"
                aria-invalid={Boolean(createForm.formState.errors.name)}
                {...createForm.register("name")}
              />
            </FormField>
            <FormField
              id="manager-email"
              label="Email address"
              description="Used to sign in to the CaterPro manager dashboard."
              error={createForm.formState.errors.email?.message}
            >
              <Input
                id="manager-email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(createForm.formState.errors.email)}
                {...createForm.register("email")}
              />
            </FormField>
            <FormField
              id="manager-password"
              label="Initial password"
              description="At least 12 characters. Share it securely and let the owner change it after first sign-in."
              error={createForm.formState.errors.password?.message}
            >
              <Input
                id="manager-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(createForm.formState.errors.password)}
                {...createForm.register("password")}
              />
            </FormField>
            <FormField
              id="manager-phone"
              label="Phone number"
              description="Optional. Include the country code when possible."
              error={createForm.formState.errors.phone?.message}
            >
              <Input
                id="manager-phone"
                type="tel"
                autoComplete="tel"
                aria-invalid={Boolean(createForm.formState.errors.phone)}
                {...createForm.register("phone")}
              />
            </FormField>

            {createMutation.isError && (
              <p className="text-destructive text-sm" role="alert">
                {createMutation.error.message}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating…" : "Create account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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
      <ConfirmationDialog
        open={Boolean(applicationAction)}
        onOpenChange={(open) => {
          if (!open) setApplicationAction(null);
        }}
        title={
          applicationAction?.decision === "approved"
            ? `Approve ${applicationAction.user.name} as a Manager?`
            : `Decline ${applicationAction?.user.name}'s application?`
        }
        description={
          applicationAction?.decision === "approved"
            ? "This grants Manager access to the account and records the approval in the Admin audit trail."
            : "The application will be recorded as declined. The account remains a Customer and cannot access manager tools."
        }
        confirmLabel={
          applicationReviewMutation.isPending
            ? "Saving…"
            : applicationAction?.decision === "approved"
              ? "Approve application"
              : "Decline application"
        }
        confirmDisabled={
          applicationReviewMutation.isPending || !applicationAction
        }
        destructive={applicationAction?.decision === "rejected"}
        onConfirm={() => {
          if (applicationAction) {
            applicationReviewMutation.mutate(applicationAction);
          }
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
      <NativeSelect
        id={`role-${user.id}`}
        className="h-9 w-auto rounded-lg px-2 text-xs"
        value={value}
        onChange={(event) => onChange(event.target.value as AdminUserRole)}
      >
        <option value="customer">Customer</option>
        <option value="manager">Manager</option>
        <option value="admin">Admin</option>
      </NativeSelect>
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
