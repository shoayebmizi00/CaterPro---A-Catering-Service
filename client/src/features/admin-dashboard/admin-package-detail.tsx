"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBdt } from "@/features/bookings/api";
import { cn } from "@/lib/utils";
import {
  fetchAdminPackage,
  moderateAdminPackage,
  type AdminPackage,
} from "./api";

const statuses: AdminPackage["publicationStatus"][] = [
  "draft",
  "published",
  "archived",
];

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusVariant(status: AdminPackage["publicationStatus"]) {
  if (status === "published") return "default";
  if (status === "archived") return "destructive";
  return "secondary";
}

export function AdminPackageDetail({ packageId }: { packageId: string }) {
  const queryClient = useQueryClient();
  const [pendingStatus, setPendingStatus] = useState<
    AdminPackage["publicationStatus"] | null
  >(null);

  const packageQuery = useQuery({
    queryKey: ["admin-package", packageId],
    queryFn: ({ signal }) => fetchAdminPackage(packageId, signal),
  });

  const moderateMutation = useMutation({
    mutationFn: (status: AdminPackage["publicationStatus"]) =>
      moderateAdminPackage(packageId, status),
    onSuccess: async (updated) => {
      toast.success(`Package is now ${updated.publicationStatus}.`);
      setPendingStatus(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-package"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-packages"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const pkg = packageQuery.data;

  if (packageQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading package">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (packageQuery.isError || !pkg) {
    return (
      <ErrorState
        title="Package could not be loaded"
        description={
          packageQuery.error?.message ?? "The package was not found."
        }
        action={
          <Button variant="outline" onClick={() => void packageQuery.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }

  return (
    <section>
      <Link
        href="/dashboard/admin/packages"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to packages
      </Link>

      <SectionHeader
        eyebrow="Package moderation"
        title={pkg.name}
        description={pkg.description}
        className="mt-6"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant(pkg.publicationStatus)}>
              {pkg.publicationStatus}
            </Badge>
            {pkg.isFeatured && <Badge variant="secondary">featured</Badge>}
            {!pkg.isActive && <Badge variant="destructive">inactive</Badge>}
            <Link
              href={`/dashboard/admin/packages/${encodeURIComponent(packageId)}/edit`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Edit package information
            </Link>
          </div>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          {pkg.images.length > 0 && (
            <div className="border-border bg-card overflow-hidden rounded-2xl border p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {pkg.images
                  .slice()
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((image) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={image.url}
                      src={image.url}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full rounded-xl object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ))}
              </div>
            </div>
          )}

          <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h3 className="font-medium">Menu items</h3>
            {pkg.menuItems.length === 0 ? (
              <p className="text-muted-foreground mt-2 text-sm">
                This package has no menu items.
              </p>
            ) : (
              <ul className="divide-border mt-3 divide-y">
                {pkg.menuItems.map((item) => (
                  <li
                    key={`${item.category}-${item.name}-${item.sortOrder}`}
                    className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-muted-foreground mt-1 text-xs leading-5">
                        {item.description}
                      </p>
                    </div>
                    <Badge variant="secondary">{item.category}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {pkg.additionalInformation && (
            <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
              <h3 className="font-medium">Additional information</h3>
              <p className="text-muted-foreground mt-2 text-sm leading-6">
                {pkg.additionalInformation}
              </p>
            </div>
          )}
        </div>

        <aside className="space-y-5">
          <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h3 className="font-medium">Package summary</h3>
            <dl className="mt-3">
              <SummaryRow
                label="Price per person"
                value={formatBdt(pkg.pricePerPerson)}
              />
              <SummaryRow label="Currency" value={pkg.currency} />
              <SummaryRow
                label="Minimum guests"
                value={String(pkg.minGuestCount)}
              />
              <SummaryRow
                label="Category"
                value={pkg.category?.name ?? "None"}
              />
              <SummaryRow
                label="Homepage highlight"
                value={pkg.isFeatured ? "Featured" : "Standard"}
              />
              <SummaryRow label="Slug" value={pkg.slug} />
              <SummaryRow label="Created" value={formatDate(pkg.createdAt)} />
              <SummaryRow label="Updated" value={formatDate(pkg.updatedAt)} />
            </dl>
          </div>

          <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h3 className="font-medium">Manager</h3>
            {pkg.manager ? (
              <div className="mt-3">
                <Link
                  href={`/dashboard/admin/managers/${pkg.manager.id}`}
                  className="text-sm font-medium underline-offset-4 hover:underline"
                >
                  {pkg.manager.businessName || pkg.manager.name}
                </Link>
                <p className="text-muted-foreground mt-1 text-xs break-all">
                  {pkg.manager.email}
                </p>
                <p className="mt-2">
                  <Badge
                    variant={
                      pkg.manager.status === "active"
                        ? "default"
                        : "destructive"
                    }
                  >
                    {pkg.manager.status}
                  </Badge>
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground mt-2 text-sm">
                No manager is associated with this package.
              </p>
            )}
          </div>

          <div className="border-border bg-card rounded-2xl border p-5 sm:p-6">
            <h3 className="font-medium">Moderation</h3>
            <p className="text-muted-foreground mt-1 text-xs leading-5">
              Changes are recorded in the audit trail. Existing bookings keep
              their package snapshot regardless of moderation.
            </p>
            <div className="mt-4 space-y-2">
              {statuses.map((option) => (
                <Button
                  key={option}
                  className="w-full"
                  variant={
                    pkg.publicationStatus === option ? "default" : "outline"
                  }
                  disabled={
                    pkg.publicationStatus === option ||
                    moderateMutation.isPending
                  }
                  onClick={() => setPendingStatus(option)}
                >
                  {option === "draft"
                    ? "Return to draft"
                    : option === "published"
                      ? "Publish package"
                      : "Archive package"}
                </Button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <ConfirmationDialog
        open={Boolean(pendingStatus)}
        onOpenChange={(open) => {
          if (!open) setPendingStatus(null);
        }}
        title={`Set “${pkg.name}” to ${pendingStatus}?`}
        description={
          pendingStatus === "published"
            ? "Publishing makes this package visible in the public catalog to every customer."
            : pendingStatus === "archived"
              ? "Archiving hides the package from the public catalog. Booked packages keep their snapshot and existing bookings are unaffected."
              : "Returning the package to draft hides it from the public catalog until it is published again."
        }
        confirmLabel={
          moderateMutation.isPending ? "Saving…" : "Confirm moderation"
        }
        confirmDisabled={moderateMutation.isPending || !pendingStatus}
        destructive={pendingStatus === "archived"}
        onConfirm={() => {
          if (pendingStatus) moderateMutation.mutate(pendingStatus);
        }}
      />
    </section>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      className={cn(
        "border-border flex items-start justify-between gap-3 border-b py-2.5 last:border-0",
      )}
    >
      <dt className="text-muted-foreground shrink-0 text-xs">{label}</dt>
      <dd className="text-right text-sm break-all">{value}</dd>
    </div>
  );
}
