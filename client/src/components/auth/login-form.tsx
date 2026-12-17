"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(12).max(128),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthFailed = searchParams.get("error") === "oauth";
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
    try {
      const { error } = await authClient.signIn.email({
        ...values,
        callbackURL: `${window.location.origin}/dashboard`,
      });

      if (error) {
        setFormError("Email or password is incorrect. Please try again.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setFormError("Sign-in is temporarily unavailable. Please try again.");
    }
  }

  async function signInWithGoogle() {
    setFormError("");
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${window.location.origin}/dashboard`,
        errorCallbackURL: `${window.location.origin}/login?error=oauth`,
      });

      if (error) {
        setFormError("Google sign-in failed. Please try again.");
      }
    } catch {
      setFormError("Google sign-in is temporarily unavailable.");
    }
  }

  return (
    <section className="border-border bg-card w-full max-w-md rounded-xl border p-6 shadow-sm sm:p-8">
      <p className="text-primary text-sm font-semibold tracking-[0.16em] uppercase">
        Welcome back
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Sign in</h1>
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

      <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
        <div>
          <label className="text-sm font-medium" htmlFor="email">
            Email address
          </label>
          <input
            {...register("email")}
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            className="border-input bg-background focus-visible:ring-ring mt-1.5 h-10 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-2"
          />
          {errors.email && (
            <p className="text-destructive mt-1 text-xs" role="alert">
              Enter a valid email address.
            </p>
          )}
        </div>
        <div>
          <label className="text-sm font-medium" htmlFor="password">
            Password
          </label>
          <input
            {...register("password")}
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            className="border-input bg-background focus-visible:ring-ring mt-1.5 h-10 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-2"
          />
          {errors.password && (
            <p className="text-destructive mt-1 text-xs" role="alert">
              Enter your password.
            </p>
          )}
        </div>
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
          href="/register"
        >
          Create an account
        </Link>
      </p>
    </section>
  );
}
