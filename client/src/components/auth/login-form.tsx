"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { getSafeCallbackPath } from "@/lib/auth-redirect";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(12).max(128),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthFailed = searchParams.get("error") === "oauth";
  const callbackURL = searchParams.get("callbackURL");
  const registerHref = callbackURL
    ? `/register?callbackURL=${encodeURIComponent(callbackURL)}`
    : "/register";
  const [formError, setFormError] = useState(
    oauthFailed
      ? "Google sign-in failed. Please try again or use your email."
      : "",
  );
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
    try {
      const { error } = await authClient.signIn.email({
        ...values,
        callbackURL: `${window.location.origin}${callbackPath}`,
      });

      if (error) {
        setFormError("Email or password is incorrect. Please try again.");
        return;
      }

      router.replace(callbackPath);
      router.refresh();
    } catch {
      setFormError("Sign-in is temporarily unavailable. Please try again.");
    }
  }

  async function signInWithGoogle() {
    setFormError("");
    const callbackPath = getSafeCallbackPath(
      callbackURL,
      window.location.origin,
    );
    const errorCallbackURL = new URL("/login", window.location.origin);
    errorCallbackURL.searchParams.set("error", "oauth");
    if (callbackPath !== "/dashboard") {
      errorCallbackURL.searchParams.set("callbackURL", callbackPath);
    }
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${window.location.origin}${callbackPath}`,
        errorCallbackURL: errorCallbackURL.toString(),
      });

      if (error) {
        setFormError("Google sign-in failed. Please try again.");
      }
    } catch {
      setFormError("Google sign-in is temporarily unavailable.");
    }
  }

  return (
    <section className="border-border bg-card rounded-card shadow-soft w-full max-w-md border p-6 sm:p-9">
      <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
        Welcome back
      </p>
      <h1 className="font-display mt-3 text-4xl tracking-tight">Sign in</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Access your CaterPro account to manage your events.
      </p>

      <Button
        type="button"
        variant="outline"
        className="mt-7 w-full"
        disabled={isSubmitting}
        onClick={signInWithGoogle}
      >
        Continue with Google
      </Button>

      <div className="text-muted-foreground my-6 flex items-center gap-3 text-xs">
        <span className="bg-border h-px flex-1" />
        <span>OR WITH EMAIL</span>
        <span className="bg-border h-px flex-1" />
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
          <Input
            {...register("password")}
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : undefined}
          />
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
