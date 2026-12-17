"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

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

export function RegisterForm() {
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
    try {
      const { error } = await authClient.signUp.email({
        name: values.name,
        email: values.email,
        password: values.password,
        image: values.image || undefined,
        ...(values.phone ? { phone: values.phone } : {}),
        callbackURL: `${window.location.origin}/dashboard`,
      });

      if (error) {
        setFormError(
          "We could not create your account. Check the details or try signing in.",
        );
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setFormError("Registration is temporarily unavailable. Please try again.");
    }
  }

  return (
    <section className="border-border bg-card w-full max-w-md rounded-xl border p-6 shadow-sm sm:p-8">
      <p className="text-primary text-sm font-semibold tracking-[0.16em] uppercase">
        Join CaterPro
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Create your account
      </h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Customer accounts are created with customer access by default.
      </p>

      <form
        className="mt-7 space-y-4"
        onSubmit={handleSubmit(submit)}
        noValidate
      >
        <div>
          <label className="text-sm font-medium" htmlFor="name">
            Full name
          </label>
          <input
            {...register("name")}
            id="name"
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            className="border-input bg-background focus-visible:ring-ring mt-1.5 h-10 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-2"
          />
          {errors.name && (
            <p className="text-destructive mt-1 text-xs" role="alert">
              Enter a name between 2 and 100 characters.
            </p>
          )}
        </div>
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
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            className="border-input bg-background focus-visible:ring-ring mt-1.5 h-10 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-2"
          />
          {errors.password && (
            <p className="text-destructive mt-1 text-xs" role="alert">
              Use a password between 12 and 128 characters.
            </p>
          )}
        </div>
        <div>
          <label className="text-sm font-medium" htmlFor="phone">
            Phone <span className="text-muted-foreground">(optional)</span>
          </label>
          <input
            {...register("phone")}
            id="phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            className="border-input bg-background focus-visible:ring-ring mt-1.5 h-10 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-2"
          />
          {errors.phone && (
            <p className="text-destructive mt-1 text-xs" role="alert">
              Enter a valid phone number.
            </p>
          )}
        </div>
        <div>
          <label className="text-sm font-medium" htmlFor="image">
            Profile image URL{" "}
            <span className="text-muted-foreground">(optional)</span>
          </label>
          <input
            {...register("image")}
            id="image"
            type="url"
            autoComplete="url"
            aria-invalid={Boolean(errors.image)}
            className="border-input bg-background focus-visible:ring-ring mt-1.5 h-10 w-full rounded-md border px-3 text-sm outline-none focus-visible:ring-2"
          />
          {errors.image && (
            <p className="text-destructive mt-1 text-xs" role="alert">
              Use a secure HTTPS image URL.
            </p>
          )}
        </div>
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
        <Link className="text-foreground font-medium underline" href="/login">
          Sign in
        </Link>
      </p>
    </section>
  );
}
