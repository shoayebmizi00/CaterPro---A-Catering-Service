"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { getSafeCallbackPath } from "@/lib/auth-redirect";

const phonePattern = /^[0-9+() -]{7,20}$/;

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  password: z.string().min(12).max(128),
  phone: z
    .string()
    .refine((value) => value.length === 0 || phonePattern.test(value))
    .optional(),
  image: z
    .string()
    .refine(
      (value) =>
        value.length === 0 ||
        (URL.canParse(value) && new URL(value).protocol === "https:"),
    )
    .optional(),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterForm({ callbackURL }: { callbackURL: string | null }) {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", phone: "", image: "" },
  });

  async function submit(values: RegisterValues) {
    setFormError("");
    const callbackPath = getSafeCallbackPath(
      callbackURL,
      window.location.origin,
    );
    try {
      const { error } = await authClient.signUp.email({
        name: values.name,
        email: values.email,
        password: values.password,
        image: values.image || undefined,
        ...(values.phone ? { phone: values.phone } : {}),
        callbackURL: `${window.location.origin}${callbackPath}`,
      });

      if (error) {
        setFormError(
          "We could not create your account. Check the details or try signing in.",
        );
        return;
      }

      router.replace(callbackPath);
      router.refresh();
    } catch {
      setFormError(
        "Registration is temporarily unavailable. Please try again.",
      );
    }
  }

  return (
    <section className="border-border bg-card rounded-card shadow-soft w-full max-w-md border p-6 sm:p-9">
      <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
        Join CaterPro
      </p>
      <h1 className="font-display mt-3 text-4xl tracking-tight">
        Create your account
      </h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Customer accounts are created with customer access by default.
      </p>

      <form
        className="mt-7 space-y-5"
        onSubmit={handleSubmit(submit)}
        noValidate
      >
        <FormField
          id="name"
          label="Full name"
          error={
            errors.name
              ? "Enter a name between 2 and 100 characters."
              : undefined
          }
        >
          <Input
            {...register("name")}
            id="name"
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "name-error" : undefined}
          />
        </FormField>
        <FormField
          id="email"
          label="Email address"
          error={errors.email ? "Enter a valid email address." : undefined}
        >
          <Input
            {...register("email")}
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
        </FormField>
        <FormField
          id="password"
          label="Password"
          error={
            errors.password
              ? "Use a password between 12 and 128 characters."
              : undefined
          }
        >
          <Input
            {...register("password")}
            id="password"
            type="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : undefined}
          />
        </FormField>
        <FormField id="phone" label="Phone (optional)">
          <Input
            {...register("phone")}
            id="phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "phone-error" : undefined}
          />
          {errors.phone && (
            <p
              className="text-destructive text-xs"
              id="phone-error"
              role="alert"
            >
              Enter a valid phone number.
            </p>
          )}
        </FormField>
        <FormField id="image" label="Profile image URL (optional)">
          <Input
            {...register("image")}
            id="image"
            type="url"
            autoComplete="url"
            aria-invalid={Boolean(errors.image)}
            aria-describedby={errors.image ? "image-error" : undefined}
          />
          {errors.image && (
            <p
              className="text-destructive text-xs"
              id="image-error"
              role="alert"
            >
              Use a secure HTTPS image URL.
            </p>
          )}
        </FormField>
        {formError && (
          <p className="text-destructive text-sm" role="alert">
            {formError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Creating account…" : "Create customer account"}
        </Button>
      </form>

      <p className="text-muted-foreground mt-6 text-center text-sm">
        Already have an account?{" "}
        <Link
          className="text-foreground font-medium underline"
          href={
            callbackURL
              ? `/login?callbackURL=${encodeURIComponent(callbackURL)}`
              : "/login"
          }
        >
          Sign in
        </Link>
      </p>
    </section>
  );
}
