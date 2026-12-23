"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BrandLogo } from "@/components/layout/brand-logo";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-error";
import { getSafeCallbackPath, resolvePostAuthPath } from "@/lib/auth-redirect";
import { SocialAuthButtons } from "./social-auth-buttons";

const phonePattern = /^[0-9+() -]{7,20}$/;

const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.email(),
    password: z.string().min(12).max(128),
    requestedRole: z.enum(["customer", "manager"]),
    managerApplicationBusinessName: z.string().trim().max(120),
    managerApplicationMessage: z.string().trim().max(1000),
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
  })
  .superRefine((values, context) => {
    if (
      values.requestedRole === "manager" &&
      values.managerApplicationBusinessName.length < 2
    ) {
      context.addIssue({
        code: "custom",
        path: ["managerApplicationBusinessName"],
        message: "Enter your catering business name.",
      });
    }
  });

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterForm({ callbackURL }: { callbackURL: string | null }) {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      requestedRole: "customer",
      managerApplicationBusinessName: "",
      managerApplicationMessage: "",
      phone: "",
      image: "",
    },
  });
  const requestedRole = useWatch({ control, name: "requestedRole" });
  const isManagerApplication = requestedRole === "manager";

  async function submit(values: RegisterValues) {
    setFormError("");
    const callbackPath = getSafeCallbackPath(
      callbackURL,
      window.location.origin,
    );
    const explicitCallback =
      callbackPath === "/dashboard" ? null : callbackPath;
    try {
      const { data, error } = await authClient.signUp.email({
        name: values.name,
        email: values.email,
        password: values.password,
        image: values.image || undefined,
        ...(values.phone ? { phone: values.phone } : {}),
        requestedRole: values.requestedRole,
        ...(isManagerApplication
          ? {
              applicationBusinessName: values.managerApplicationBusinessName,
              applicationMessage: values.managerApplicationMessage || undefined,
            }
          : {}),
        ...(explicitCallback
          ? {
              callbackURL: `${window.location.origin}${explicitCallback}`,
            }
          : {}),
      });

      if (error) {
        setFormError(getAuthErrorMessage(error.code, "sign-up"));
        return;
      }

      if (isManagerApplication) {
        toast.success(
          "Account created. Your manager application is awaiting Admin review.",
        );
      }
      router.replace(
        isManagerApplication
          ? "/dashboard/customer"
          : resolvePostAuthPath(
              explicitCallback,
              window.location.origin,
              data?.user?.role,
            ),
      );
      router.refresh();
    } catch {
      setFormError(
        "Registration is temporarily unavailable. Please try again.",
      );
    }
  }

  return (
    <section className="border-border bg-card rounded-card shadow-soft w-full max-w-xl border p-6 sm:p-9">
      <div className="flex items-center gap-3">
        <BrandLogo priority alt="" sizes="44px" className="size-11" />
        <p className="text-brand-gold text-xs font-semibold tracking-[0.18em] uppercase">
          CATERPRO · GATHER BEAUTIFULLY
        </p>
      </div>
      <h1 className="font-display mt-3 text-4xl tracking-tight">
        Create your account
      </h1>
      <p className="text-muted-foreground mt-2 text-sm leading-6">
        Choose how you&apos;ll use CaterPro. Manager access is granted only
        after Admin approval.
      </p>

      <div className="mt-7">
        <SocialAuthButtons
          callbackURL={callbackURL}
          disabled={isSubmitting || isManagerApplication}
          onError={setFormError}
        />
        {isManagerApplication && (
          <p className="text-muted-foreground -mt-2 mb-6 text-xs leading-5">
            Social sign-up creates a Customer account. Use email to submit a
            Manager application for Admin review.
          </p>
        )}
      </div>

      <form className="space-y-5" onSubmit={handleSubmit(submit)} noValidate>
        <fieldset>
          <legend className="mb-3 text-sm font-medium">Account type</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label
              className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                !isManagerApplication
                  ? "border-brand-gold bg-brand-forest-soft"
                  : "border-border hover:border-brand-gold/60"
              }`}
            >
              <input
                {...register("requestedRole")}
                type="radio"
                value="customer"
                className="accent-brand-gold"
              />
              <span className="ml-2 font-medium">Customer</span>
              <span className="text-muted-foreground mt-2 block text-xs leading-5">
                Explore packages, book catering, and track your events.
              </span>
            </label>
            <label
              className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                isManagerApplication
                  ? "border-brand-gold bg-brand-forest-soft"
                  : "border-border hover:border-brand-gold/60"
              }`}
            >
              <input
                {...register("requestedRole")}
                type="radio"
                value="manager"
                className="accent-brand-gold"
              />
              <span className="ml-2 font-medium">Catering Manager</span>
              <span className="text-muted-foreground mt-2 block text-xs leading-5">
                Apply to manage a catering business. Admin approval is required.
              </span>
            </label>
          </div>
        </fieldset>

        {isManagerApplication && (
          <div className="border-brand-gold/40 bg-brand-forest-soft space-y-4 rounded-xl border p-4">
            <p className="text-sm leading-6">
              Your account will start with Customer access. If approved, an
              Admin will enable the Manager dashboard.
            </p>
            <FormField
              id="manager-application-business"
              label="Catering business name"
              error={errors.managerApplicationBusinessName?.message}
            >
              <Input
                {...register("managerApplicationBusinessName")}
                id="manager-application-business"
                autoComplete="organization"
                aria-invalid={Boolean(errors.managerApplicationBusinessName)}
              />
            </FormField>
            <FormField
              id="manager-application-message"
              label="About your business (optional)"
              description="Share a brief note to help the Admin review your application."
              error={errors.managerApplicationMessage?.message}
            >
              <Textarea
                {...register("managerApplicationMessage")}
                id="manager-application-message"
                rows={3}
                maxLength={1000}
              />
            </FormField>
          </div>
        )}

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
          />
        </FormField>
        <FormField
          id="password"
          label="Password"
          description="Use at least 12 characters."
          error={
            errors.password
              ? "Use a password between 12 and 128 characters."
              : undefined
          }
        >
          <div className="relative">
            <Input
              {...register("password")}
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password
                  ? "password-description password-error"
                  : "password-description"
              }
              className="pr-12"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-1 h-9 w-9 -translate-y-1/2"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" size={17} />
              ) : (
                <Eye aria-hidden="true" size={17} />
              )}
            </Button>
          </div>
        </FormField>
        <FormField
          id="phone"
          label="Phone (optional)"
          error={errors.phone ? "Enter a valid phone number." : undefined}
        >
          <Input
            {...register("phone")}
            id="phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
          />
        </FormField>
        <FormField
          id="image"
          label="Profile image URL (optional)"
          error={errors.image ? "Use a secure HTTPS image URL." : undefined}
        >
          <Input
            {...register("image")}
            id="image"
            type="url"
            autoComplete="url"
            aria-invalid={Boolean(errors.image)}
          />
        </FormField>
        {formError && (
          <p className="text-destructive text-sm" role="alert">
            {formError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting
            ? "Creating account…"
            : isManagerApplication
              ? "Create account & apply"
              : "Create customer account"}
        </Button>
      </form>

      <p className="text-muted-foreground mt-6 text-center text-sm">
        Already have an account?{" "}
        <Link
          className="text-brand-gold font-medium underline"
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
