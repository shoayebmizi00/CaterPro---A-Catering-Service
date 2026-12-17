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
import {
  fetchCustomerProfile,
  updateCustomerProfile,
  uploadCustomerProfileImage,
} from "./api";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(100),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine(
      (value) => value === "" || /^[0-9+() -]{7,20}$/.test(value),
      "Enter a valid phone number.",
    ),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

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

export function CustomerProfile() {
  const queryClient = useQueryClient();
  const imageInput = useRef<HTMLInputElement>(null);
  const profileQuery = useQuery({
    queryKey: ["customer-profile"],
    queryFn: ({ signal }) => fetchCustomerProfile(signal),
  });
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: "", phone: "" },
  });
  const profileMutation = useMutation({
    mutationFn: updateCustomerProfile,
    onSuccess: async (profile) => {
      queryClient.setQueryData(["customer-profile"], profile);
      toast.success("Your profile has been updated.");
      form.reset({
        name: profile.name,
        phone: profile.phone ?? "",
      });
      await queryClient.invalidateQueries({ queryKey: ["customer-overview"] });
    },
  });
  const imageMutation = useMutation({
    mutationFn: uploadCustomerProfileImage,
    onSuccess: (profile) => {
      queryClient.setQueryData(["customer-profile"], profile);
      toast.success("Your profile photo has been updated.");
      if (imageInput.current) imageInput.current.value = "";
    },
  });
  const profile = profileQuery.data;

  useEffect(() => {
    if (!profile) return;
    form.reset({ name: profile.name, phone: profile.phone ?? "" });
  }, [form, profile]);

  if (profileQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading profile">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <ErrorState
        title="Profile could not be loaded"
        description={
          profileQuery.error?.message ?? "Your profile is not available."
        }
        action={
          <Button variant="outline" onClick={() => void profileQuery.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }

  function submitProfile(values: ProfileFormValues) {
    profileMutation.mutate({
      name: values.name,
      phone: values.phone.trim() || null,
    });
  }

  function chooseProfileImage(file?: File) {
    if (!file) return;
    if (!allowedImageTypes.has(file.type)) {
      toast.error("Choose a JPEG, PNG, or WebP image.");
      if (imageInput.current) imageInput.current.value = "";
      return;
    }
    if (file.size > maxImageBytes) {
      toast.error("Choose an image smaller than 5 MB.");
      if (imageInput.current) imageInput.current.value = "";
      return;
    }
    imageMutation.mutate(file);
  }

  return (
    <section>
      <SectionHeader
        eyebrow="Account settings"
        title="My profile"
        description="Keep your contact details current so catering partners can coordinate your event."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form
          onSubmit={form.handleSubmit(submitProfile)}
          className="border-border bg-card space-y-5 rounded-2xl border p-5 sm:p-7"
        >
          <h2 className="font-display text-2xl">Personal information</h2>
          <FormField
            id="customer-name"
            label="Full name"
            error={form.formState.errors.name?.message}
          >
            <Input
              id="customer-name"
              autoComplete="name"
              aria-invalid={Boolean(form.formState.errors.name)}
              aria-describedby={
                form.formState.errors.name ? "customer-name-error" : undefined
              }
              {...form.register("name")}
            />
          </FormField>
          <FormField
            id="customer-email"
            label="Email address"
            description="Email changes are managed through your authentication account."
          >
            <Input
              id="customer-email"
              type="email"
              value={profile.email}
              readOnly
              aria-readonly="true"
            />
          </FormField>
          <FormField
            id="customer-phone"
            label="Phone number"
            description="Optional. Include your country code when possible."
            error={form.formState.errors.phone?.message}
          >
            <Input
              id="customer-phone"
              type="tel"
              autoComplete="tel"
              aria-invalid={Boolean(form.formState.errors.phone)}
              aria-describedby={
                form.formState.errors.phone
                  ? "customer-phone-error"
                  : "customer-phone-description"
              }
              {...form.register("phone")}
            />
          </FormField>
          <p className="text-muted-foreground text-xs leading-5">
            Your account role and status are controlled by CaterPro and cannot
            be changed here.
          </p>
          {profileMutation.isError && (
            <p className="text-destructive text-sm" role="alert">
              {profileMutation.error.message}
            </p>
          )}
          <Button type="submit" disabled={profileMutation.isPending}>
            {profileMutation.isPending ? "Saving…" : "Save changes"}
          </Button>
        </form>

        <aside className="border-border bg-card rounded-2xl border p-5 sm:p-7">
          <h2 className="font-display text-2xl">Profile photo</h2>
          <p className="text-muted-foreground mt-2 text-sm leading-6">
            Use a JPEG, PNG, or WebP image up to 5 MB.
          </p>
          <div className="mt-6 flex items-center gap-4">
            <Avatar size="lg" className="size-16">
              {profile.profileImageUrl && (
                <AvatarImage
                  src={profile.profileImageUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                />
              )}
              <AvatarFallback>{initials(profile.name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-medium">{profile.name}</p>
              <p className="text-muted-foreground truncate text-xs">
                {profile.email}
              </p>
            </div>
          </div>
          <input
            ref={imageInput}
            className="sr-only"
            id="profile-image-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) =>
              chooseProfileImage(event.currentTarget.files?.[0])
            }
          />
          <Button
            type="button"
            variant="outline"
            className="mt-6 w-full"
            disabled={imageMutation.isPending}
            onClick={() => imageInput.current?.click()}
          >
            {imageMutation.isPending ? "Uploading…" : "Choose a new photo"}
          </Button>
          {imageMutation.isError && (
            <p className="text-destructive mt-3 text-sm" role="alert">
              {imageMutation.error.message}
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
