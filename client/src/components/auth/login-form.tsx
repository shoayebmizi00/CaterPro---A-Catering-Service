"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { BrandLogo } from "@/components/layout/brand-logo";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-error";
import { getSafeCallbackPath, resolvePostAuthPath } from "@/lib/auth-redirect";
import { SocialAuthButtons } from "./social-auth-buttons";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(12).max(128),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthFailed = searchParams.get("error") === "oauth";
  const oauthProvider =
    searchParams.get("provider") === "github" ? "GitHub" : "Google";
  const callbackURL = searchParams.get("callbackURL");
  const registerHref = callbackURL
    ? `/register?callbackURL=${encodeURIComponent(callbackURL)}`
    : "/register";
  const [formError, setFormError] = useState(
    oauthFailed
      ? `${oauthProvider} sign-in failed. Please try again or use your email.`
      : "",
  );
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function submit(values: LoginValues) {
    setFormError("");
    const callbackPath = getSafeCallbackPath(
      callbackURL,
      window.location.origin,
    );
    const explicitCallback =
      callbackPath === "/dashboard" ? null : callbackPath;
    try {
      const { data, error } = await authClient.signIn.email({
        ...values,
        ...(explicitCallback
          ? {
              callbackURL: `${window.location.origin}${explicitCallback}`,
            }
          : {}),
      });

      if (error) {
        setFormError(getAuthErrorMessage(error.code, "sign-in"));
        return;
      }

      router.replace(
        resolvePostAuthPath(
          explicitCallback,
          window.location.origin,
          data?.user?.role,
        ),
      );
      router.refresh();
    } catch {
      setFormError("Sign-in is temporarily unavailable. Please try again.");
    }
  }

  return (
    <section className="border-border bg-card rounded-card shadow-soft w-full max-w-md border p-6 sm:p-9">
      <div className="flex items-center gap-3">
        <BrandLogo priority alt="" sizes="44px" className="size-11" />
        <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
          Welcome back
        </p>
      </div>
      <h1 className="font-display mt-3 text-4xl tracking-tight">Sign in</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Access your CaterPro account to manage your events.
      </p>

      <div className="mt-7">
        <SocialAuthButtons
          callbackURL={callbackURL}
          disabled={isSubmitting}
          onError={setFormError}
        />
      </div>

      <form className="space-y-5" onSubmit={handleSubmit(submit)} noValidate>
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
          error={errors.password ? "Enter your password." : undefined}
        >
          <div className="relative">
            <Input
              {...register("password")}
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : undefined}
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
        {formError && (
          <p className="text-destructive text-sm" role="alert">
            {formError}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="text-muted-foreground mt-6 text-center text-sm">
        New to CaterPro?{" "}
        <Link
          className="text-foreground font-medium underline"
          href={registerHref}
        >
          Create an account
        </Link>
      </p>
    </section>
  );
}
