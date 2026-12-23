"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Pencil, Plus, Tags } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  createAdminCategory,
  deactivateAdminCategory,
  fetchAdminCategories,
  updateAdminCategory,
  type AdminCategory,
} from "./api";

function isSupportedCategoryImageUrl(value: string) {
  if (value === "") return true;
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    ["res.cloudinary.com", "i.ibb.co", "i.ibb.co.com"].includes(
      url.hostname.toLowerCase(),
    )
  );
}

const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Enter at least 2 characters.")
    .max(120)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers, and hyphens only.",
    ),
  description: z
    .string()
    .trim()
    .max(1000, "Keep the description under 1000 characters."),
  icon: z.string().trim().max(50),
  image: z
    .string()
    .trim()
    .refine(
      isSupportedCategoryImageUrl,
      "Enter an HTTPS Cloudinary or ImgBB image URL, or leave it empty.",
    ),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium" }).format(
    new Date(value),
  );
}

function toFormValues(category: AdminCategory | null): CategoryFormValues {
  return {
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
    icon: category?.icon ?? "",
    image: category?.image?.url ?? "",
  };
}

export function AdminCategories() {
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<{
    category: AdminCategory | null;
  } | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<AdminCategory | null>(
    null,
  );

  const categoriesQuery = useQuery({
    queryKey: ["admin-categories"],
    queryFn: ({ signal }) => fetchAdminCategories({ page: 1, signal }),
  });

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: toFormValues(null),
  });

  useEffect(() => {
    if (editor) form.reset(toFormValues(editor.category));
  }, [editor, form]);

  const saveMutation = useMutation({
    mutationFn: async (values: CategoryFormValues) => {
      const input = {
        name: values.name,
        slug: values.slug,
        description: values.description,
        icon: values.icon.trim() || null,
        image: values.image
          ? { url: values.image, publicId: `categories/${values.slug}` }
          : null,
      };
      return editor?.category
        ? updateAdminCategory(editor.category.id, input)
        : createAdminCategory(input);
    },
    onSuccess: async (category) => {
      toast.success(
        editor?.category
          ? `Category ${category.name} updated.`
          : `Category ${category.name} created.`,
      );
      setEditor(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-categories"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin-categories-filter"],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const archiveMutation = useMutation({
    mutationFn: (category: AdminCategory) =>
      deactivateAdminCategory(category.id),
    onSuccess: async (category) => {
      toast.success(`Category ${category.name} archived.`);
      setArchiveTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-categories"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin-categories-filter"],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (error) => toast.error(error.message),
  });

  const reactivateMutation = useMutation({
    mutationFn: (category: AdminCategory) =>
      updateAdminCategory(category.id, { isActive: true }),
    onSuccess: async (category) => {
      toast.success(`Category ${category.name} reactivated.`);
      await queryClient.invalidateQueries({ queryKey: ["admin-categories"] });
    },
    onError: (error) => toast.error(error.message),
  });

  const categories = categoriesQuery.data?.data ?? [];

  return (
    <section>
      <SectionHeader
        eyebrow="Catalog structure"
        title="Categories"
        description="Create and maintain the categories customers use to browse packages. Archiving never deletes data — existing packages keep their category reference."
        action={
          <Button onClick={() => setEditor({ category: null })}>
            <Plus aria-hidden="true" />
            New category
          </Button>
        }
      />

      {categoriesQuery.isPending ? (
        <div
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          role="status"
          aria-label="Loading categories"
        >
          {[0, 1, 2].map((item) => (
            <Skeleton className="h-40 w-full rounded-2xl" key={item} />
          ))}
        </div>
      ) : categoriesQuery.isError ? (
        <ErrorState
          title="Categories could not be loaded"
          description={categoriesQuery.error.message}
          action={
            <Button
              variant="outline"
              onClick={() => void categoriesQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : categories.length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Create the first category so managers can publish packages against it."
          action={
            <Button onClick={() => setEditor({ category: null })}>
              <Plus aria-hidden="true" />
              New category
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <li
              key={category.id}
              className="border-border bg-card flex flex-col rounded-2xl border p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="bg-brand-forest-soft text-brand-forest flex size-10 items-center justify-center rounded-full">
                  {category.icon ? (
                    <span aria-hidden="true" className="text-sm font-semibold">
                      {category.icon}
                    </span>
                  ) : (
                    <Tags aria-hidden="true" size={17} />
                  )}
                </span>
                <Badge variant={category.isActive ? "default" : "destructive"}>
                  {category.isActive ? "active" : "archived"}
                </Badge>
              </div>
              <h3 className="mt-4 font-medium">{category.name}</h3>
              <p className="text-muted-foreground mt-1 text-xs break-all">
                /{category.slug}
              </p>
              <p className="text-muted-foreground mt-3 line-clamp-3 text-sm leading-6">
                {category.description || "No description provided."}
              </p>
              <p className="text-muted-foreground mt-4 text-xs">
                Updated {formatDate(category.updatedAt)}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditor({ category })}
                >
                  <Pencil aria-hidden="true" />
                  Edit
                </Button>
                {category.isActive ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setArchiveTarget(category)}
                  >
                    Archive
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={reactivateMutation.isPending}
                    onClick={() => reactivateMutation.mutate(category)}
                  >
                    Reactivate
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={Boolean(editor)}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editor?.category ? "Edit category" : "New category"}
            </DialogTitle>
            <DialogDescription>
              Name, slug, and description shape how customers find packages.
              Slugs must stay unique.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) =>
              saveMutation.mutate(values),
            )}
          >
            <FormField
              id="category-name"
              label="Name"
              error={form.formState.errors.name?.message}
            >
              <Input
                id="category-name"
                placeholder="Wedding"
                aria-invalid={Boolean(form.formState.errors.name)}
                {...form.register("name")}
              />
            </FormField>
            <FormField
              id="category-slug"
              label="Slug"
              description="Lowercase letters, numbers, and hyphens."
              error={form.formState.errors.slug?.message}
            >
              <Input
                id="category-slug"
                placeholder="wedding"
                aria-invalid={Boolean(form.formState.errors.slug)}
                {...form.register("slug")}
              />
            </FormField>
            <FormField
              id="category-description"
              label="Description"
              error={form.formState.errors.description?.message}
            >
              <Textarea
                id="category-description"
                placeholder="Short summary shown to customers."
                aria-invalid={Boolean(form.formState.errors.description)}
                {...form.register("description")}
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="category-icon"
                label="Icon"
                description="Optional short label, up to 50 characters."
                error={form.formState.errors.icon?.message}
              >
                <Input
                  id="category-icon"
                  placeholder="💍"
                  aria-invalid={Boolean(form.formState.errors.icon)}
                  {...form.register("icon")}
                />
              </FormField>
              <FormField
                id="category-image"
                label="Image URL"
                description="Optional HTTPS Cloudinary or ImgBB URL."
                error={form.formState.errors.image?.message}
              >
                <Input
                  id="category-image"
                  type="url"
                  placeholder="https://res.cloudinary.com/… or https://i.ibb.co/…"
                  aria-invalid={Boolean(form.formState.errors.image)}
                  {...form.register("image")}
                />
              </FormField>
            </div>

            {saveMutation.isError && (
              <p className="text-destructive text-sm" role="alert">
                {saveMutation.error.message}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditor(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending
                  ? "Saving…"
                  : editor?.category
                    ? "Save changes"
                    : "Create category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title={`Archive ${archiveTarget?.name}?`}
        description="The category is hidden from new package selection and the public catalog. Nothing is deleted: existing packages, bookings, and snapshots keep their references, and the category can be reactivated later."
        confirmLabel={
          archiveMutation.isPending ? "Archiving…" : "Archive category"
        }
        confirmDisabled={archiveMutation.isPending || !archiveTarget}
        destructive
        onConfirm={() => {
          if (archiveTarget) archiveMutation.mutate(archiveTarget);
        }}
      />
    </section>
  );
}
