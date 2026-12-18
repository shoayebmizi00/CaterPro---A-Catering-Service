"use client";

import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  fetchManagerBusinessProfile,
  fetchManagerProfile,
  updateManagerBusinessProfile,
  updateManagerPersonalProfile,
  uploadManagerBusinessImage,
  uploadManagerPersonalImage,
} from "./api";

const phoneSchema = z
  .string()
  .trim()
  .max(20)
  .refine(
    (value) => value === "" || /^[0-9+() -]{7,20}$/.test(value),
    "Enter a valid phone number.",
  );

const businessSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(120),
  description: z.string().trim().max(2000),
  contactNumber: phoneSchema,
  addressLine: z.string().trim().max(240),
  city: z.string().trim().max(100),
  postalCode: z.string().trim().max(20),
  country: z.string().trim().max(100),
});

const personalSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(100),
  phone: phoneSchema,
});

type BusinessValues = z.infer<typeof businessSchema>;
type PersonalValues = z.infer<typeof personalSchema>;

const maxImageBytes = 5 * 1024 * 1024;
const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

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

function imageError(file?: File) {
  if (!file) return "Choose an image to upload.";
  if (!allowedImageTypes.has(file.type)) {
    return "Choose a JPEG, PNG, or WebP image.";
  }
  if (file.size > maxImageBytes) {
    return "Choose an image smaller than 5 MB.";
  }
  return null;
}

export function ManagerBusinessProfile() {
  const queryClient = useQueryClient();
  const businessImageInput = useRef<HTMLInputElement>(null);
  const personalImageInput = useRef<HTMLInputElement>(null);
  const businessQuery = useQuery({
    queryKey: ["manager-business-profile"],
    queryFn: ({ signal }) => fetchManagerBusinessProfile(signal),
  });
  const personalQuery = useQuery({
    queryKey: ["manager-personal-profile"],
    queryFn: ({ signal }) => fetchManagerProfile(signal),
  });
  const businessForm = useForm<BusinessValues>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      name: "",
      description: "",
      contactNumber: "",
      addressLine: "",
      city: "",
      postalCode: "",
      country: "",
    },
  });
  const personalForm = useForm<PersonalValues>({
    resolver: zodResolver(personalSchema),
    defaultValues: { name: "", phone: "" },
  });

  const businessMutation = useMutation({
    mutationFn: updateManagerBusinessProfile,
    onSuccess: async (profile) => {
      queryClient.setQueryData(["manager-business-profile"], profile);
      businessForm.reset({
        name: profile.name,
        description: profile.description,
        contactNumber: profile.contactNumber ?? "",
        addressLine: profile.address.addressLine,
        city: profile.address.city,
        postalCode: profile.address.postalCode,
        country: profile.address.country,
      });
      toast.success("Business profile saved.");
    },
    onError: (error) => toast.error(error.message),
  });
  const personalMutation = useMutation({
    mutationFn: updateManagerPersonalProfile,
    onSuccess: async (profile) => {
      queryClient.setQueryData(["manager-personal-profile"], profile);
      personalForm.reset({
        name: profile.name,
        phone: profile.phone ?? "",
      });
      toast.success("Personal details saved.");
    },
    onError: (error) => toast.error(error.message),
  });
  const businessImageMutation = useMutation({
    mutationFn: uploadManagerBusinessImage,
    onSuccess: (profile) => {
      queryClient.setQueryData(["manager-business-profile"], profile);
      toast.success("Business image updated.");
      if (businessImageInput.current) businessImageInput.current.value = "";
    },
    onError: (error) => toast.error(error.message),
  });
  const personalImageMutation = useMutation({
    mutationFn: uploadManagerPersonalImage,
    onSuccess: (profile) => {
      queryClient.setQueryData(["manager-personal-profile"], profile);
      toast.success("Profile photo updated.");
      if (personalImageInput.current) personalImageInput.current.value = "";
    },
    onError: (error) => toast.error(error.message),
  });
  const businessProfile = businessQuery.data;
  const personalProfile = personalQuery.data;

  useEffect(() => {
    if (!businessProfile) return;
    businessForm.reset({
      name: businessProfile.name,
      description: businessProfile.description,
      contactNumber: businessProfile.contactNumber ?? "",
      addressLine: businessProfile.address.addressLine,
      city: businessProfile.address.city,
      postalCode: businessProfile.address.postalCode,
      country: businessProfile.address.country,
    });
  }, [businessForm, businessProfile]);

  useEffect(() => {
    if (!personalProfile) return;
    personalForm.reset({
      name: personalProfile.name,
      phone: personalProfile.phone ?? "",
    });
  }, [personalForm, personalProfile]);

  if (businessQuery.isPending || personalQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading profile">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    );
  }

  if (businessQuery.isError || personalQuery.isError || !personalProfile) {
    return (
      <ErrorState
        title="Business profile could not be loaded"
        description={
          businessQuery.error?.message ??
          personalQuery.error?.message ??
          "Your account profile is not available."
        }
        action={
          <Button
            variant="outline"
            onClick={() => {
              void businessQuery.refetch();
              void personalQuery.refetch();
            }}
          >
            Try again
          </Button>
        }
      />
    );
  }

  function submitBusiness(values: BusinessValues) {
    businessMutation.mutate({
      name: values.name,
      description: values.description,
      contactNumber: values.contactNumber.trim() || null,
      address: {
        addressLine: values.addressLine,
        city: values.city,
        postalCode: values.postalCode,
        country: values.country,
      },
    });
  }

  function submitPersonal(values: PersonalValues) {
    personalMutation.mutate({
      name: values.name,
      phone: values.phone.trim() || null,
    });
  }

  function selectImage(
    file: File | undefined,
    target: "business" | "personal",
  ) {
    if (!file) return;
    const error = imageError(file);
    if (error) {
      toast.error(error);
      return;
    }
    if (target === "business") businessImageMutation.mutate(file);
    else personalImageMutation.mutate(file);
  }

  return (
    <section>
      <SectionHeader
        eyebrow="Manager settings"
        title="Business profile"
        description="Keep the business details and personal contact information that customers and CaterPro use to identify your catering service up to date."
      />

      <div className="space-y-6">
        <form
          onSubmit={businessForm.handleSubmit(submitBusiness)}
          className="border-border bg-card space-y-5 rounded-2xl border p-5 sm:p-7"
        >
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div>
              <h2 className="font-display text-2xl">Catering business</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                These details are separate from your login and role.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Avatar size="lg" className="size-14">
                {businessProfile?.imageUrl && (
                  <AvatarImage
                    src={businessProfile.imageUrl}
                    alt={`${businessProfile.name} business`}
                  />
                )}
                <AvatarFallback>
                  {initials(businessProfile?.name ?? personalProfile.name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <input
                  ref={businessImageInput}
                  className="sr-only"
                  id="manager-business-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) =>
                    selectImage(event.currentTarget.files?.[0], "business")
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!businessProfile || businessImageMutation.isPending}
                  onClick={() => businessImageInput.current?.click()}
                >
                  {businessImageMutation.isPending
                    ? "Uploading…"
                    : "Change image"}
                </Button>
                <p className="text-muted-foreground mt-1 text-xs">
                  JPEG, PNG or WebP · up to 5 MB
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              id="business-name"
              label="Business name"
              error={businessForm.formState.errors.name?.message}
            >
              <Input
                id="business-name"
                aria-invalid={Boolean(businessForm.formState.errors.name)}
                {...businessForm.register("name")}
              />
            </FormField>
            <FormField
              id="business-phone"
              label="Business contact number"
              error={businessForm.formState.errors.contactNumber?.message}
            >
              <Input
                id="business-phone"
                type="tel"
                autoComplete="tel"
                aria-invalid={Boolean(
                  businessForm.formState.errors.contactNumber,
                )}
                {...businessForm.register("contactNumber")}
              />
            </FormField>
            <FormField
              id="business-description"
              label="Description"
              error={businessForm.formState.errors.description?.message}
              className="md:col-span-2"
            >
              <Textarea
                id="business-description"
                rows={4}
                aria-invalid={Boolean(
                  businessForm.formState.errors.description,
                )}
                {...businessForm.register("description")}
              />
            </FormField>
            <FormField
              id="business-address"
              label="Street address"
              error={businessForm.formState.errors.addressLine?.message}
            >
              <Input
                id="business-address"
                autoComplete="street-address"
                aria-invalid={Boolean(
                  businessForm.formState.errors.addressLine,
                )}
                {...businessForm.register("addressLine")}
              />
            </FormField>
            <FormField
              id="business-city"
              label="City"
              error={businessForm.formState.errors.city?.message}
            >
              <Input
                id="business-city"
                autoComplete="address-level2"
                aria-invalid={Boolean(businessForm.formState.errors.city)}
                {...businessForm.register("city")}
              />
            </FormField>
            <FormField
              id="business-postal-code"
              label="Postal code"
              error={businessForm.formState.errors.postalCode?.message}
            >
              <Input
                id="business-postal-code"
                autoComplete="postal-code"
                aria-invalid={Boolean(businessForm.formState.errors.postalCode)}
                {...businessForm.register("postalCode")}
              />
            </FormField>
            <FormField
              id="business-country"
              label="Country"
              error={businessForm.formState.errors.country?.message}
            >
              <Input
                id="business-country"
                autoComplete="country-name"
                aria-invalid={Boolean(businessForm.formState.errors.country)}
                {...businessForm.register("country")}
              />
            </FormField>
          </div>
          {businessMutation.isError && (
            <p className="text-destructive text-sm" role="alert">
              {businessMutation.error.message}
            </p>
          )}
          {businessImageMutation.isError && (
            <p className="text-destructive text-sm" role="alert">
              {businessImageMutation.error.message}
            </p>
          )}
          <Button type="submit" disabled={businessMutation.isPending}>
            {businessMutation.isPending ? "Saving…" : "Save business profile"}
          </Button>
        </form>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <form
            onSubmit={personalForm.handleSubmit(submitPersonal)}
            className="border-border bg-card space-y-5 rounded-2xl border p-5 sm:p-7"
          >
            <h2 className="font-display text-2xl">Personal information</h2>
            <FormField
              id="manager-personal-name"
              label="Full name"
              error={personalForm.formState.errors.name?.message}
            >
              <Input
                id="manager-personal-name"
                autoComplete="name"
                aria-invalid={Boolean(personalForm.formState.errors.name)}
                {...personalForm.register("name")}
              />
            </FormField>
            <FormField
              id="manager-personal-email"
              label="Email address"
              description="Managed by your authentication account."
            >
              <Input
                id="manager-personal-email"
                type="email"
                value={personalProfile.email}
                readOnly
                aria-readonly="true"
              />
            </FormField>
            <FormField
              id="manager-personal-phone"
              label="Phone number"
              error={personalForm.formState.errors.phone?.message}
            >
              <Input
                id="manager-personal-phone"
                type="tel"
                autoComplete="tel"
                aria-invalid={Boolean(personalForm.formState.errors.phone)}
                {...personalForm.register("phone")}
              />
            </FormField>
            <p className="text-muted-foreground text-xs leading-5">
              Your role and account status are controlled by CaterPro and cannot
              be changed here.
            </p>
            {personalMutation.isError && (
              <p className="text-destructive text-sm" role="alert">
                {personalMutation.error.message}
              </p>
            )}
            <Button type="submit" disabled={personalMutation.isPending}>
              {personalMutation.isPending ? "Saving…" : "Save personal details"}
            </Button>
          </form>

          <aside className="border-border bg-card rounded-2xl border p-5 sm:p-7">
            <h2 className="font-display text-2xl">Profile photo</h2>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              This photo is used for your account identity.
            </p>
            <div className="mt-6 flex items-center gap-4">
              <Avatar size="lg" className="size-16">
                {personalProfile.profileImageUrl && (
                  <AvatarImage
                    src={personalProfile.profileImageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                  />
                )}
                <AvatarFallback>
                  {initials(personalProfile.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-medium">{personalProfile.name}</p>
                <p className="text-muted-foreground truncate text-xs">
                  {personalProfile.email}
                </p>
              </div>
            </div>
            <input
              ref={personalImageInput}
              className="sr-only"
              id="manager-personal-image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) =>
                selectImage(event.currentTarget.files?.[0], "personal")
              }
            />
            <Button
              type="button"
              variant="outline"
              className="mt-6 w-full"
              disabled={personalImageMutation.isPending}
              onClick={() => personalImageInput.current?.click()}
            >
              {personalImageMutation.isPending
                ? "Uploading…"
                : "Choose a new photo"}
            </Button>
            {personalImageMutation.isError && (
              <p className="text-destructive mt-3 text-sm" role="alert">
                {personalImageMutation.error.message}
              </p>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
