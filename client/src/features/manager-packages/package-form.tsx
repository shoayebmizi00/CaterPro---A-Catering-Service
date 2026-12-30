"use client";

import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ImagePlus, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  cleanupAdminPackageImages,
  fetchAdminPackage,
  updateAdminPackage,
  uploadAdminPackageImage,
} from "@/features/admin-dashboard/api";
import { fetchPublicCategories } from "@/features/public-catalog/api";
import { getNextImageSrc } from "@/lib/image-url";
import {
  createManagerPackage,
  cleanupManagerPackageImages,
  fetchManagerPackage,
  updateManagerPackage,
  uploadManagerPackageImage,
} from "./api";
import type { ManagerPackageImage, ManagerPackageInput } from "./api";

const menuCategories = [
  "Appetizer",
  "Main Course",
  "Dessert",
  "Beverage",
  "Other",
] as const;

const packageFormSchema = z
  .object({
    name: z.string().trim().min(2, "Use at least 2 characters.").max(100),
    description: z
      .string()
      .trim()
      .min(10, "Describe the package in at least 10 characters.")
      .max(5000),
    categoryId: z.string().regex(/^[a-f\d]{24}$/i, "Choose a category."),
    pricePerPerson: z
      .string()
      .regex(/^\d{1,9}(?:\.\d{1,2})?$/, "Enter a valid price.")
      .refine((value) => Number(value) > 0, "Price must be greater than zero."),
    minGuestCount: z.number().int().min(1).max(100000),
    images: z
      .array(
        z.object({
          publicId: z.string().min(1),
          url: z.string().url(),
          width: z.number(),
          height: z.number(),
          sortOrder: z.number().int().min(0),
        }),
      )
      .max(10, "Add no more than 10 package images."),
    menuItems: z
      .array(
        z.object({
          name: z.string().trim().min(1, "Enter a menu item name.").max(100),
          description: z.string().trim().max(1000),
          category: z.enum(menuCategories),
          imagePublicId: z.string().nullable(),
          sortOrder: z.number().int().min(0),
        }),
      )
      .max(50),
    additionalInformation: z.string().trim().max(5000),
    publicationStatus: z.enum(["draft", "published"]),
    isFeatured: z.boolean().optional(),
  })
  .superRefine((values, context) => {
    if (values.publicationStatus !== "published") return;
    if (values.images.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["images"],
        message: "Add at least one package image before publishing.",
      });
    }
    if (values.menuItems.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["menuItems"],
        message: "Add at least one menu item before publishing.",
      });
    }
  });

type PackageFormValues = z.infer<typeof packageFormSchema>;

const defaultValues: PackageFormValues = {
  name: "",
  description: "",
  categoryId: "",
  pricePerPerson: "",
  minGuestCount: 1,
  images: [],
  menuItems: [],
  additionalInformation: "",
  publicationStatus: "draft",
  isFeatured: false,
};

function packageImageValues(images: ManagerPackageImage[]) {
  return images.map((image, index) => ({ ...image, sortOrder: index }));
}

export function PackageForm({
  mode,
  packageId,
  scope = "manager",
}: {
  mode: "create" | "edit";
  packageId?: string;
  scope?: "manager" | "admin";
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isAdminEdit = scope === "admin";
  const [uploading, setUploading] = useState(false);
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const uploadedPublicIds = useRef(new Set<string>());

  const categoriesQuery = useQuery({
    queryKey: ["manager-package-categories"],
    queryFn: async ({ signal }) => {
      const response = await fetchPublicCategories(signal);
      return response.data;
    },
  });
  const packageQuery = useQuery({
    queryKey: [isAdminEdit ? "admin-package" : "manager-package", packageId],
    queryFn: ({ signal }) =>
      isAdminEdit
        ? fetchAdminPackage(packageId!, signal)
        : fetchManagerPackage(packageId!, signal),
    enabled: mode === "edit" && Boolean(packageId),
  });

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PackageFormValues>({
    resolver: zodResolver(packageFormSchema),
    defaultValues,
  });
  const imagesArray = useFieldArray({ control, name: "images" });
  const menuArray = useFieldArray({ control, name: "menuItems" });
  const status = useWatch({ control, name: "publicationStatus" });
  const menuItemValues = useWatch({ control, name: "menuItems" });
  const hasCategories = (categoriesQuery.data?.length ?? 0) > 0;
  const imageUrls = { ...assetUrls };
  for (const image of packageQuery.data?.images ?? []) {
    imageUrls[image.publicId] ??= image.url;
  }
  for (const item of packageQuery.data?.menuItems ?? []) {
    if (item.image) imageUrls[item.image.publicId] ??= item.image.url;
  }

  useEffect(
    () => () => {
      const publicIds = [...uploadedPublicIds.current];
      if (publicIds.length > 0) {
        const cleanup = isAdminEdit
          ? packageId
            ? cleanupAdminPackageImages(packageId, publicIds)
            : Promise.reject(new Error("Admin package ID is required."))
          : cleanupManagerPackageImages(publicIds);
        void cleanup.catch((error: unknown) => {
          toast.error(
            error instanceof Error
              ? error.message
              : "Unused uploaded images could not be cleaned up.",
          );
        });
      }
    },
    [isAdminEdit, packageId],
  );

  useEffect(() => {
    const packageData = packageQuery.data;
    if (!packageData) return;
    reset({
      name: packageData.name,
      description: packageData.description,
      categoryId: packageData.category?.id ?? "",
      pricePerPerson: packageData.pricePerPerson,
      minGuestCount: packageData.minGuestCount,
      images: packageImageValues(packageData.images),
      menuItems: packageData.menuItems.map((item, index) => ({
        name: item.name,
        description: item.description,
        category: item.category,
        imagePublicId: item.image?.publicId ?? null,
        sortOrder: index,
      })),
      additionalInformation: packageData.additionalInformation,
      publicationStatus:
        packageData.publicationStatus === "published" ? "published" : "draft",
      isFeatured: packageData.isFeatured === true,
    });
  }, [packageQuery.data, reset]);

  const saveMutation = useMutation({
    mutationFn: (values: PackageFormValues) => {
      const { isFeatured, ...baseValues } = values;
      const payload: ManagerPackageInput = {
        ...baseValues,
        images: values.images.map(({ publicId, sortOrder }) => ({
          publicId,
          sortOrder,
        })),
        menuItems: values.menuItems.map((item) => ({
          ...item,
          sortOrder: item.sortOrder,
        })),
      };
      if (mode === "create") return createManagerPackage(payload);
      return isAdminEdit
        ? updateAdminPackage(packageId!, { ...payload, isFeatured })
        : updateManagerPackage(packageId!, payload);
    },
    onSuccess: async (savedPackage) => {
      if (isAdminEdit) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["admin-package"] }),
          queryClient.invalidateQueries({ queryKey: ["admin-packages"] }),
          queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
        ]);
      } else {
        await queryClient.invalidateQueries({
          queryKey: ["manager-packages"],
        });
      }
      toast.success(
        mode === "create"
          ? "Package created."
          : isAdminEdit
            ? "Package information updated."
            : "Package updated.",
      );
      router.push(
        isAdminEdit
          ? `/dashboard/admin/packages/${packageId}`
          : "/dashboard/manager/packages",
      );
      router.refresh();
      return savedPackage;
    },
    onError: (error: Error) => setSubmitError(error.message),
  });

  async function uploadFile(file?: File) {
    if (!file) return undefined;
    setUploading(true);
    setSubmitError("");
    try {
      const image =
        isAdminEdit && packageId
          ? await uploadAdminPackageImage(packageId, file)
          : isAdminEdit
            ? undefined
            : await uploadManagerPackageImage(file);
      if (!image) {
        throw new Error("Admin package ID is required for image uploads.");
      }
      uploadedPublicIds.current.add(image.publicId);
      setAssetUrls((current) => ({ ...current, [image.publicId]: image.url }));
      toast.success("Image uploaded.");
      return image;
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "The image upload failed.",
      );
      return undefined;
    } finally {
      setUploading(false);
    }
  }

  function removeImage(publicId: string) {
    const images = imagesArray.fields.filter(
      (image) => image.publicId !== publicId,
    );
    imagesArray.replace(
      images.map((image, index) => ({ ...image, sortOrder: index })),
    );
    setAssetUrls((current) => {
      const next = { ...current };
      delete next[publicId];
      return next;
    });
    const cleanup = isAdminEdit
      ? packageId
        ? cleanupAdminPackageImages(packageId, [publicId])
        : Promise.reject(new Error("Admin package ID is required."))
      : cleanupManagerPackageImages([publicId]);
    void cleanup.catch((error: unknown) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "The unused image could not be cleaned up.",
      );
    });
  }

  async function submit(values: PackageFormValues) {
    setSubmitError("");
    await saveMutation.mutateAsync(values);
  }

  if (
    categoriesQuery.isLoading ||
    (mode === "edit" && packageQuery.isLoading)
  ) {
    return (
      <p className="text-muted-foreground py-8" role="status">
        Loading package form…
      </p>
    );
  }

  if (categoriesQuery.error || (mode === "edit" && packageQuery.error)) {
    return (
      <p className="text-destructive py-8" role="alert">
        {categoriesQuery.error
          ? "Package categories could not be loaded. Refresh the page to try again."
          : packageQuery.error instanceof Error
            ? packageQuery.error.message
            : "The package form could not be loaded."}
      </p>
    );
  }

  return (
    <div className="max-w-4xl">
      <Link
        href={
          isAdminEdit
            ? `/dashboard/admin/packages/${packageId}`
            : "/dashboard/manager/packages"
        }
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to packages
      </Link>
      <div className="mt-5">
        <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
          {isAdminEdit ? "Platform administration" : "Manager workspace"}
        </p>
        <h2 className="font-display mt-2 text-3xl tracking-tight sm:text-4xl">
          {mode === "create"
            ? "Create a catering package"
            : isAdminEdit
              ? "Edit package information"
              : "Edit package"}
        </h2>
        <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
          Keep pricing clear, describe the menu, and add real package photos.
          Drafts can be saved before every detail is ready.
        </p>
      </div>

      {categoriesQuery.isSuccess && !hasCategories && (
        <p
          className="border-border bg-muted/50 text-muted-foreground mt-6 rounded-xl border p-4 text-sm leading-6"
          role="status"
        >
          No active package categories are available. Ask an administrator to
          add or activate a category before creating a package.
        </p>
      )}

      <form
        className="mt-8 space-y-8"
        onSubmit={handleSubmit(submit)}
        noValidate
      >
        <section className="border-border bg-card rounded-card space-y-5 border p-5 sm:p-7">
          <h3 className="font-display text-2xl">Package details</h3>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              id="package-name"
              label="Package name"
              error={errors.name?.message}
              className="sm:col-span-2"
            >
              <Input
                id="package-name"
                {...register("name")}
                aria-invalid={Boolean(errors.name)}
                maxLength={100}
              />
            </FormField>
            <FormField
              id="package-category"
              label="Category"
              error={errors.categoryId?.message}
            >
              <NativeSelect
                id="package-category"
                {...register("categoryId")}
                disabled={!hasCategories}
              >
                <option value="">
                  {categoriesQuery.isPending
                    ? "Loading categories…"
                    : categoriesQuery.isError
                      ? "Categories unavailable"
                      : hasCategories
                        ? "Choose a category"
                        : "No active categories"}
                </option>
                {(categoriesQuery.data ?? []).map((category) => (
                  <option value={category.id} key={category.id}>
                    {category.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField
              id="package-price"
              label="Price per person (BDT)"
              error={errors.pricePerPerson?.message}
            >
              <Input
                id="package-price"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                {...register("pricePerPerson")}
                aria-invalid={Boolean(errors.pricePerPerson)}
              />
            </FormField>
            <FormField
              id="package-min-guests"
              label="Minimum guest count"
              error={errors.minGuestCount?.message}
            >
              <Input
                id="package-min-guests"
                type="number"
                min="1"
                max="100000"
                {...register("minGuestCount", { valueAsNumber: true })}
                aria-invalid={Boolean(errors.minGuestCount)}
              />
            </FormField>
            <FormField
              id="package-status"
              label="Publication status"
              description={
                isAdminEdit
                  ? "Change publication status separately using moderation controls."
                  : "Publishing requires at least one package image and one menu item."
              }
            >
              {isAdminEdit ? (
                <p className="text-sm font-medium capitalize">
                  {packageQuery.data?.publicationStatus ?? "Loading…"}
                </p>
              ) : (
                <NativeSelect
                  id="package-status"
                  {...register("publicationStatus")}
                  disabled={mode === "edit"}
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </NativeSelect>
              )}
            </FormField>
            {isAdminEdit && (
              <FormField
                id="package-featured"
                label="Homepage highlight"
                description="Featured published packages are shown first on the public home page."
                className="sm:col-span-2"
              >
                <label className="flex items-center gap-2 text-sm">
                  <input
                    id="package-featured"
                    type="checkbox"
                    className="border-input text-primary focus-visible:ring-ring accent-primary size-4 shrink-0 rounded focus-visible:ring-2"
                    {...register("isFeatured")}
                  />
                  Feature this package on the homepage
                </label>
              </FormField>
            )}
            <FormField
              id="package-description"
              label="Description"
              error={errors.description?.message}
              className="sm:col-span-2"
            >
              <Textarea
                id="package-description"
                rows={5}
                maxLength={5000}
                {...register("description")}
                aria-invalid={Boolean(errors.description)}
              />
            </FormField>
            <FormField
              id="package-additional"
              label="Additional information"
              description="Optional dietary notes, service details, or other useful context."
              className="sm:col-span-2"
              error={errors.additionalInformation?.message}
            >
              <Textarea
                id="package-additional"
                rows={3}
                maxLength={5000}
                {...register("additionalInformation")}
              />
            </FormField>
          </div>
        </section>

        <section className="border-border bg-card rounded-card space-y-5 border p-5 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl">Package images</h3>
              <p className="text-muted-foreground mt-1 text-sm">
                JPEG, PNG, or WebP; maximum 5 MB each.
              </p>
            </div>
            <label className="border-border hover:bg-muted inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-medium">
              <ImagePlus aria-hidden="true" size={16} />
              Upload image
              <input
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploading || imagesArray.fields.length >= 10}
                onChange={async (event) => {
                  const image = await uploadFile(event.target.files?.[0]);
                  event.target.value = "";
                  if (!image) return;
                  imagesArray.append({
                    ...image,
                    sortOrder: imagesArray.fields.length,
                  });
                }}
              />
            </label>
          </div>
          {errors.images?.message && (
            <p className="text-destructive text-sm" role="alert">
              {errors.images.message}
            </p>
          )}
          {imagesArray.fields.length === 0 ? (
            <p className="text-muted-foreground border-border rounded-xl border border-dashed p-6 text-sm">
              No package images added yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {imagesArray.fields.map((image, index) => (
                <div
                  className="border-border relative aspect-[4/3] overflow-hidden rounded-xl border"
                  key={image.id}
                >
                  {imageUrls[image.publicId] && (
                    <Image
                      src={getNextImageSrc(imageUrls[image.publicId])}
                      alt={`Package image ${index + 1}`}
                      fill
                      sizes="(max-width: 640px) 45vw, 240px"
                      className="object-cover"
                    />
                  )}
                  <button
                    type="button"
                    className="bg-background/95 text-destructive absolute top-2 right-2 inline-flex size-9 items-center justify-center rounded-full shadow"
                    aria-label={`Remove package image ${index + 1}`}
                    onClick={() => removeImage(image.publicId)}
                  >
                    <Trash2 aria-hidden="true" size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="border-border bg-card rounded-card space-y-5 border p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl">Menu builder</h3>
              <p className="text-muted-foreground mt-1 text-sm">
                Add and arrange the dishes included with this package.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                menuArray.append({
                  name: "",
                  description: "",
                  category: "Main Course",
                  imagePublicId: null,
                  sortOrder: menuArray.fields.length,
                })
              }
              disabled={menuArray.fields.length >= 50}
            >
              <Plus aria-hidden="true" size={16} />
              Add menu item
            </Button>
          </div>
          {errors.menuItems?.message && (
            <p className="text-destructive text-sm" role="alert">
              {errors.menuItems.message}
            </p>
          )}
          {menuArray.fields.length === 0 ? (
            <p className="text-muted-foreground border-border rounded-xl border border-dashed p-6 text-sm">
              Drafts can be saved without menu items. Add at least one before
              publishing.
            </p>
          ) : (
            <div className="space-y-4">
              {menuArray.fields.map((item, index) => {
                const imagePublicId = menuItemValues?.[index]?.imagePublicId;
                return (
                  <div
                    className="border-border grid gap-4 rounded-xl border p-4 sm:grid-cols-2"
                    key={item.id}
                  >
                    <FormField
                      id={`menu-item-${index}-name`}
                      label={`Menu item ${index + 1}`}
                      error={errors.menuItems?.[index]?.name?.message}
                    >
                      <Input
                        id={`menu-item-${index}-name`}
                        {...register(`menuItems.${index}.name`)}
                        maxLength={100}
                      />
                    </FormField>
                    <FormField
                      id={`menu-item-${index}-category`}
                      label="Food category"
                    >
                      <NativeSelect
                        id={`menu-item-${index}-category`}
                        {...register(`menuItems.${index}.category`)}
                      >
                        {menuCategories.map((category) => (
                          <option value={category} key={category}>
                            {category}
                          </option>
                        ))}
                      </NativeSelect>
                    </FormField>
                    <FormField
                      id={`menu-item-${index}-description`}
                      label="Description"
                      className="sm:col-span-2"
                      error={errors.menuItems?.[index]?.description?.message}
                    >
                      <Textarea
                        id={`menu-item-${index}-description`}
                        rows={2}
                        maxLength={1000}
                        {...register(`menuItems.${index}.description`)}
                      />
                    </FormField>
                    <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                      <label className="border-border hover:bg-muted inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm">
                        <ImagePlus aria-hidden="true" size={15} />
                        {imagePublicId ? "Change dish image" : "Add dish image"}
                        <input
                          className="sr-only"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploading}
                          onChange={async (event) => {
                            const image = await uploadFile(
                              event.target.files?.[0],
                            );
                            event.target.value = "";
                            if (!image) return;
                            setValue(
                              `menuItems.${index}.imagePublicId`,
                              image.publicId,
                              { shouldDirty: true },
                            );
                          }}
                        />
                      </label>
                      {imagePublicId && imageUrls[imagePublicId] && (
                        <Image
                          src={getNextImageSrc(imageUrls[imagePublicId])}
                          alt={`Menu item ${index + 1}`}
                          width={48}
                          height={48}
                          className="size-12 rounded-lg object-cover"
                        />
                      )}
                      {imagePublicId && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setValue(`menuItems.${index}.imagePublicId`, null, {
                              shouldDirty: true,
                            });
                            const cleanup = isAdminEdit
                              ? packageId
                                ? cleanupAdminPackageImages(packageId, [
                                    imagePublicId,
                                  ])
                                : Promise.reject(
                                    new Error("Admin package ID is required."),
                                  )
                              : cleanupManagerPackageImages([imagePublicId]);
                            void cleanup.catch((error: unknown) => {
                              toast.error(
                                error instanceof Error
                                  ? error.message
                                  : "The unused image could not be cleaned up.",
                              );
                            });
                          }}
                        >
                          Remove image
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => menuArray.remove(index)}
                      >
                        <Trash2 aria-hidden="true" size={15} />
                        Remove item
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {submitError && (
          <p className="text-destructive text-sm" role="alert">
            {submitError}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              router.push(
                isAdminEdit
                  ? `/dashboard/admin/packages/${packageId}`
                  : "/dashboard/manager/packages",
              )
            }
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              !hasCategories ||
              isSubmitting ||
              saveMutation.isPending ||
              uploading
            }
          >
            {isSubmitting || saveMutation.isPending
              ? "Saving…"
              : isAdminEdit
                ? "Save changes"
                : status === "published"
                  ? "Save and publish"
                  : "Save draft"}
          </Button>
        </div>
      </form>
    </div>
  );
}
