"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Link2, ShieldCheck, Tags, Users } from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "@/components/layout/containers";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchAdminProfile,
  updateAdminProfile,
  uploadAdminProfileImage,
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

const controls = [
  {
    href: "/dashboard/admin/managers",
    title: "Catering managers",
    description: "Approve, activate, or deactivate manager accounts.",
    icon: ShieldCheck,
  },
  {
    href: "/dashboard/admin/customers",
    title: "Customer accounts",
    description: "Review customers and confirm role promotions.",
    icon: Users,
  },
  {
    href: "/dashboard/admin/categories",
    title: "Catalog categories",
    description: "Create, edit, archive, and reactivate categories.",
    icon: Tags,
  },
  {
    href: "/dashboard/admin/transactions",
    title: "Financial oversight",
    description: "Investigate provider transactions and record notes.",
    icon: Link2,
  },
];

export function AdminSettings() {
  const queryClient = useQueryClient();
  const imageInput = useRef<HTMLInputElement>(null);

  const profileQuery = useQuery({
    queryKey: ["admin-profile"],
    queryFn: ({ signal }) => fetchAdminProfile(signal),
  });

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: "", phone: "" },
  });

  const profileMutation = useMutation({
    mutationFn: updateAdminProfile,
    onSuccess: async (profile) => {
      queryClient.setQueryData(["admin-profile"], profile);
      toast.success("Your administrator profile has been updated.");
      form.reset({ name: profile.name, phone: profile.phone ?? "" });
    },
  });

  const imageMutation = useMutation({
    mutationFn: uploadAdminProfileImage,
    onSuccess: (profile) => {
      queryClient.setQueryData(["admin-profile"], profile);
      toast.success("Your profile photo has been updated.");
      if (imageInput.current) imageInput.current.value = "";
    },
  });

  const profile = profileQuery.data;

  useEffect(() => {
    if (profile) form.reset({ name: profile.name, phone: profile.phone ?? "" });
  }, [form, profile]);

  if (profileQuery.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading settings">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <ErrorState
        title="Settings could not be loaded"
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
        eyebrow="Administrator settings"
        title="Settings"
        description="Manage your own administrator profile and jump to the platform controls you use most."
        action={
          <div className="flex flex-wrap gap-2">
            <Badge variant="destructive">{profile.role}</Badge>
            <Badge
              variant={profile.status === "active" ? "default" : "secondary"}
            >
              {profile.status}
            </Badge>
          </div>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form
          onSubmit={form.handleSubmit((values) =>
            profileMutation.mutate({
              name: values.name,
              phone: values.phone.trim() || null,
            }),
          )}
          className="border-border bg-card space-y-5 rounded-2xl border p-5 sm:p-7"
        >
          <h2 className="font-display text-2xl">Personal information</h2>
          <FormField
            id="admin-name"
            label="Full name"
            error={form.formState.errors.name?.message}
          >
            <Input
              id="admin-name"
              autoComplete="name"
              aria-invalid={Boolean(form.formState.errors.name)}
              aria-describedby={
                form.formState.errors.name ? "admin-name-error" : undefined
              }
              {...form.register("name")}
            />
          </FormField>
          <FormField
            id="admin-email"
            label="Email address"
            description="Email changes are managed through your authentication account."
          >
            <Input
              id="admin-email"
              type="email"
              value={profile.email}
              readOnly
              aria-readonly="true"
            />
          </FormField>
          <FormField
            id="admin-phone"
            label="Phone number"
            description="Optional. Include your country code when possible."
            error={form.formState.errors.phone?.message}
          >
            <Input
              id="admin-phone"
              type="tel"
              autoComplete="tel"
              aria-invalid={Boolean(form.formState.errors.phone)}
              {...form.register("phone")}
            />
          </FormField>
          <p className="text-muted-foreground text-xs leading-5">
            Your administrator role and status are controlled by CaterPro and
            cannot be changed from this form.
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

        <aside className="space-y-5">
          <div className="border-border bg-card rounded-2xl border p-5 sm:p-7">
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
              id="admin-profile-image-upload"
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
          </div>
        </aside>
      </div>

      <section className="mt-10">
        <SectionHeader
          eyebrow="Platform controls"
          title="Administration shortcuts"
          description="Every action in these areas is validated server-side and written to the audit trail."
          className="mb-6"
        />
        <ul className="grid gap-4 sm:grid-cols-2">
          {controls.map((control) => (
            <li key={control.href}>
              <Link
                href={control.href}
                className="border-border bg-card hover:bg-muted/40 block h-full rounded-2xl border p-5 transition-colors"
              >
                <span className="bg-brand-forest-soft text-brand-forest flex size-9 items-center justify-center rounded-full">
                  <control.icon aria-hidden="true" size={17} />
                </span>
                <p className="mt-4 font-medium">{control.title}</p>
                <p className="text-muted-foreground mt-1 text-sm leading-6">
                  {control.description}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
