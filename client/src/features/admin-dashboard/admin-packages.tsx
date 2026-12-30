"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBdt } from "@/features/bookings/api";
import {
  fetchAdminCategories,
  fetchAdminPackages,
  fetchAdminUsers,
  moderateAdminPackage,
  type AdminPackage,
} from "./api";

function statusVariant(status: AdminPackage["publicationStatus"]) {
  if (status === "published") return "default";
  if (status === "archived") return "destructive";
  return "secondary";
}

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium" }).format(
    new Date(value),
  );
}

export function AdminPackages() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [managerId, setManagerId] = useState("all");
  const [status, setStatus] = useState("all");
  const [moderation, setModeration] = useState<{
    package: AdminPackage;
    status: AdminPackage["publicationStatus"];
  } | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const packagesQuery = useQuery({
    queryKey: ["admin-packages", page, search, categoryId, managerId, status],
    queryFn: ({ signal }) =>
      fetchAdminPackages({
        page,
        q: search,
        categoryId,
        managerId,
        status,
        signal,
      }),
  });
  const categoriesQuery = useQuery({
    queryKey: ["admin-categories-filter"],
    queryFn: ({ signal }) => fetchAdminCategories({ signal }),
  });
  const managersQuery = useQuery({
    queryKey: ["admin-managers-filter"],
    queryFn: ({ signal }) =>
      fetchAdminUsers({ role: "manager", page: 1, limit: 100, signal }),
  });

  const moderateMutation = useMutation({
    mutationFn: (target: NonNullable<typeof moderation>) =>
      moderateAdminPackage(target.package.id, target.status),
    onSuccess: async (updated) => {
      toast.success(`Package is now ${updated.publicationStatus}.`);
      setModeration(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-packages"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const packages = packagesQuery.data?.data ?? [];
  const meta = packagesQuery.data?.meta;
  const totalPages = typeof meta?.totalPages === "number" ? meta.totalPages : 1;
  const total = typeof meta?.total === "number" ? meta.total : packages.length;
  const categories = categoriesQuery.data?.data ?? [];
  const managers = managersQuery.data?.data ?? [];

  return (
    <section>
      <SectionHeader
        eyebrow="Content moderation"
        title="Catering Packages"
        description="Review every package across all managers. Moderation changes publication visibility only — booked packages always keep their snapshots."
      />

      <div className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_11rem_11rem_10rem]">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search package name"
            aria-label="Search packages"
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Category</span>
          <NativeSelect
            value={categoryId}
            onChange={(event) => {
              setPage(1);
              setCategoryId(event.target.value);
            }}
            aria-label="Filter packages by category"
          >
            <option value="all">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.isActive ? "" : " (archived)"}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Manager</span>
          <NativeSelect
            value={managerId}
            onChange={(event) => {
              setPage(1);
              setManagerId(event.target.value);
            }}
            aria-label="Filter packages by manager"
          >
            <option value="all">All managers</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {manager.businessProfile?.name || manager.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Status</span>
          <NativeSelect
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value);
            }}
            aria-label="Filter packages by publication status"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </NativeSelect>
        </label>
      </div>

      <p className="text-muted-foreground mb-4 text-sm" aria-live="polite">
        {total} {total === 1 ? "package" : "packages"}
      </p>

      {packagesQuery.isPending ? (
        <div className="space-y-3" role="status" aria-label="Loading packages">
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-24 w-full rounded-2xl" key={item} />
          ))}
        </div>
      ) : packagesQuery.isError ? (
        <ErrorState
          title="Packages could not be loaded"
          description={packagesQuery.error.message}
          action={
            <Button
              variant="outline"
              onClick={() => void packagesQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : packages.length === 0 ? (
        <EmptyState
          title="No packages found"
          description="Try another search, category, manager, or publication-status filter."
        />
      ) : (
        <>
          <div className="border-border bg-card hidden overflow-hidden rounded-2xl border md:block">
            <div
              role="region"
              aria-label="All packages table"
              tabIndex={0}
              className="focus-visible:ring-ring overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead className="bg-muted/70 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Package
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Category
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Manager
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Price
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Status
                    </th>
                    <th className="px-4 py-3 font-medium" scope="col">
                      Moderation
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {packages.map((pkg) => (
                    <TableRowBody
                      key={pkg.id}
                      pkg={pkg}
                      onModerate={(next) =>
                        setModeration({ package: pkg, status: next })
                      }
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ul className="space-y-3 md:hidden">
            {packages.map((pkg) => (
              <li
                key={pkg.id}
                className="border-border bg-card rounded-2xl border p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/admin/packages/${pkg.id}`}
                      className="font-medium break-words underline-offset-4 hover:underline"
                    >
                      {pkg.name}
                    </Link>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {pkg.category?.name ?? "Uncategorised"} ·{" "}
                      {pkg.minGuestCount}+ guests
                    </p>
                    {pkg.isFeatured && (
                      <Badge variant="secondary" className="mt-2">
                        Featured
                      </Badge>
                    )}
                  </div>
                  <Badge variant={statusVariant(pkg.publicationStatus)}>
                    {pkg.publicationStatus}
                  </Badge>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0">
                    <dt className="text-muted-foreground text-xs">Manager</dt>
                    <dd className="mt-1 break-words">
                      {pkg.manager?.id ? (
                        <Link
                          href={`/dashboard/admin/managers/${pkg.manager.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {pkg.manager.businessName ||
                            pkg.manager.name ||
                            "Unassigned"}
                        </Link>
                      ) : (
                        "Unassigned"
                      )}
                    </dd>
                    {pkg.manager?.email && (
                      <dd className="text-muted-foreground text-xs break-all">
                        {pkg.manager.email}
                      </dd>
                    )}
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      Price per person
                    </dt>
                    <dd className="mt-1 font-semibold">
                      {formatBdt(pkg.pricePerPerson)}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground text-xs">
                      Updated {formatDate(pkg.updatedAt)}
                    </dt>
                    <dd className="mt-2">
                      <label
                        className="sr-only"
                        htmlFor={`mobile-moderate-${pkg.id}`}
                      >
                        Moderation status for {pkg.name}
                      </label>
                      <NativeSelect
                        id={`mobile-moderate-${pkg.id}`}
                        className="h-9 w-full rounded-lg px-2 text-xs"
                        value={pkg.publicationStatus}
                        onChange={(event) =>
                          setModeration({
                            package: pkg,
                            status: event.target
                              .value as AdminPackage["publicationStatus"],
                          })
                        }
                      >
                        {(["draft", "published", "archived"] as const).map(
                          (option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ),
                        )}
                      </NativeSelect>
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
                label="Package pages"
              />
            </div>
          )}
        </>
      )}

      <ConfirmationDialog
        open={Boolean(moderation)}
        onOpenChange={(open) => {
          if (!open) setModeration(null);
        }}
        title={`Set “${moderation?.package.name}” to ${moderation?.status}?`}
        description={
          moderation?.status === "published"
            ? "Publishing makes this package visible in the public catalog to every customer."
            : moderation?.status === "archived"
              ? "Archiving hides the package from the public catalog. Existing bookings keep their package snapshot and remain unchanged."
              : "Returning the package to draft hides it from the public catalog until it is published again."
        }
        confirmLabel={
          moderateMutation.isPending ? "Saving…" : "Confirm moderation"
        }
        confirmDisabled={moderateMutation.isPending || !moderation}
        destructive={moderation?.status === "archived"}
        onConfirm={() => {
          if (moderation) moderateMutation.mutate(moderation);
        }}
      />
    </section>
  );
}

function TableRowBody({
  pkg,
  onModerate,
}: {
  pkg: AdminPackage;
  onModerate: (status: AdminPackage["publicationStatus"]) => void;
}) {
  const options: AdminPackage["publicationStatus"][] = [
    "draft",
    "published",
    "archived",
  ];
  return (
    <tr className="bg-card">
      <td className="px-4 py-4">
        <Link
          href={`/dashboard/admin/packages/${pkg.id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {pkg.name}
        </Link>
        <p className="text-muted-foreground mt-1 text-xs">
          {pkg.minGuestCount}+ guests · updated {formatDate(pkg.updatedAt)}
        </p>
        {pkg.isFeatured && (
          <Badge variant="secondary" className="mt-2">
            Featured
          </Badge>
        )}
      </td>
      <td className="text-muted-foreground px-4 py-4">
        {pkg.category?.name ?? "Uncategorised"}
      </td>
      <td className="px-4 py-4">
        <Link
          href={`/dashboard/admin/managers/${pkg.manager?.id ?? ""}`}
          className="underline-offset-4 hover:underline"
        >
          {pkg.manager?.businessName || pkg.manager?.name || "Unassigned"}
        </Link>
        <p className="text-muted-foreground mt-1 text-xs">
          {pkg.manager?.email ?? ""}
        </p>
      </td>
      <td className="px-4 py-4">{formatBdt(pkg.pricePerPerson)}</td>
      <td className="px-4 py-4">
        <Badge variant={statusVariant(pkg.publicationStatus)}>
          {pkg.publicationStatus}
        </Badge>
      </td>
      <td className="px-4 py-4">
        <label className="sr-only" htmlFor={`moderate-${pkg.id}`}>
          Moderation status for {pkg.name}
        </label>
        <NativeSelect
          id={`moderate-${pkg.id}`}
          className="h-9 w-auto rounded-lg px-2 text-xs"
          value={pkg.publicationStatus}
          onChange={(event) =>
            onModerate(event.target.value as AdminPackage["publicationStatus"])
          }
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </NativeSelect>
      </td>
    </tr>
  );
}
