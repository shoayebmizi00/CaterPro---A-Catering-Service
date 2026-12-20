"use client";

import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { SectionHeader } from "@/components/layout/containers";
import { toast } from "sonner";
import { isLocalUploadUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import {
  archiveManagerPackage,
  fetchManagerPackages,
  updateManagerPackageStatus,
} from "./api";

export function PackageList() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [archiveId, setArchiveId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [search]);

  const packagesQuery = useQuery({
    queryKey: ["manager-packages", debouncedSearch, status],
    queryFn: ({ signal }) =>
      fetchManagerPackages({
        q: debouncedSearch,
        status,
        signal,
      }),
  });

  const invalidatePackages = () =>
    queryClient.invalidateQueries({ queryKey: ["manager-packages"] });
  const statusMutation = useMutation({
    mutationFn: ({
      packageId,
      nextStatus,
    }: {
      packageId: string;
      nextStatus: "draft" | "published";
    }) => updateManagerPackageStatus(packageId, nextStatus),
    onSuccess: async (_package, variables) => {
      toast.success(
        variables.nextStatus === "published"
          ? "Package published."
          : "Package moved to drafts.",
      );
      await invalidatePackages();
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const archiveMutation = useMutation({
    mutationFn: archiveManagerPackage,
    onSuccess: async () => {
      toast.success("Package archived. Existing bookings are unchanged.");
      setArchiveId(null);
      await invalidatePackages();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const packages = packagesQuery.data ?? [];
  const packageToArchive = packages.find(
    (packageItem) => packageItem.id === archiveId,
  );

  return (
    <div>
      <SectionHeader
        eyebrow="Catering business"
        title="Your packages"
        description="Create packages, keep menus current, and choose when each offer is available to customers."
        action={
          <Link
            href="/dashboard/manager/packages/new"
            className={cn(buttonVariants(), "w-full sm:w-auto")}
          >
            Create package
          </Link>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search your packages"
          aria-label="Search your packages"
        />
        <NativeSelect
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filter packages by status"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </NativeSelect>
      </div>

      {packagesQuery.isLoading ? (
        <div className="space-y-3" role="status" aria-label="Loading packages">
          {[0, 1, 2].map((item) => (
            <div
              className="bg-muted h-28 animate-pulse rounded-2xl"
              key={item}
            />
          ))}
        </div>
      ) : packagesQuery.error ? (
        <div className="border-border rounded-2xl border p-6">
          <p className="text-destructive text-sm" role="alert">
            {packagesQuery.error instanceof Error
              ? packagesQuery.error.message
              : "Your packages could not be loaded."}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => void packagesQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : packages.length === 0 ? (
        <div className="border-border rounded-2xl border border-dashed px-6 py-12 text-center">
          <h3 className="font-display text-2xl">
            {debouncedSearch || status !== "all"
              ? "No matching packages"
              : "Start with your first package"}
          </h3>
          <p className="text-muted-foreground mx-auto mt-2 max-w-lg text-sm leading-6">
            {debouncedSearch || status !== "all"
              ? "Adjust the search or status filter to see more results."
              : "Add a clear description, per-person price, and menu. You can save a draft before adding images."}
          </p>
          {!debouncedSearch && status === "all" && (
            <Link
              href="/dashboard/manager/packages/new"
              className={cn(buttonVariants(), "mt-5")}
            >
              Create package
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {packages.map((packageItem) => (
            <article
              className="border-border bg-card grid gap-4 rounded-2xl border p-4 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center"
              key={packageItem.id}
            >
              <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-xl sm:aspect-square">
                {packageItem.images[0]?.url && (
                  <Image
                    src={packageItem.images[0].url}
                    alt={`${packageItem.name} package`}
                    fill
                    sizes="(max-width: 640px) 90vw, 144px"
                    className="object-cover"
                    unoptimized={isLocalUploadUrl(packageItem.images[0].url)}
                  />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl">{packageItem.name}</h3>
                  <Badge
                    variant={
                      packageItem.publicationStatus === "published"
                        ? "default"
                        : "secondary"
                    }
                    className="capitalize"
                  >
                    {packageItem.publicationStatus}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1 line-clamp-2 text-sm leading-6">
                  {packageItem.description}
                </p>
                <p className="text-muted-foreground mt-2 text-xs">
                  {packageItem.category?.name ?? "Category unavailable"} · BDT{" "}
                  {packageItem.pricePerPerson} per person · From{" "}
                  {packageItem.minGuestCount} guests
                </p>
              </div>
              <div className="flex flex-wrap gap-2 sm:justify-end">
                {packageItem.publicationStatus !== "archived" && (
                  <Link
                    href={`/dashboard/manager/packages/${encodeURIComponent(packageItem.id)}/edit`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                    )}
                  >
                    Edit
                  </Link>
                )}
                {packageItem.publicationStatus !== "archived" && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          packageId: packageItem.id,
                          nextStatus:
                            packageItem.publicationStatus === "published"
                              ? "draft"
                              : "published",
                        })
                      }
                    >
                      {packageItem.publicationStatus === "published"
                        ? "Move to draft"
                        : "Publish"}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setArchiveId(packageItem.id)}
                    >
                      Archive
                    </Button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(packageToArchive)}
        onOpenChange={(open) => {
          if (!open) setArchiveId(null);
        }}
        title="Archive this package?"
        description="It will be removed from public discovery. Existing bookings and their saved package details will remain unchanged."
        confirmLabel={
          archiveMutation.isPending ? "Archiving…" : "Archive package"
        }
        onConfirm={() => {
          if (archiveId) archiveMutation.mutate(archiveId);
        }}
        destructive
      />
    </div>
  );
}
