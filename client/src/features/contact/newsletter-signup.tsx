"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { publicApiRequest } from "@/lib/api-client";

const newsletterSchema = z.object({
  email: z.email(),
  consent: z.boolean().refine(Boolean, "Please confirm your subscription."),
});

type NewsletterValues = z.infer<typeof newsletterSchema>;

export function NewsletterSignup() {
  const [feedback, setFeedback] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<NewsletterValues>({
    resolver: zodResolver(newsletterSchema),
    defaultValues: { email: "", consent: false },
  });

  async function submit(values: NewsletterValues) {
    setFeedback(null);
    try {
      await publicApiRequest<{ subscribed: boolean }>("/newsletter", {
        method: "POST",
        body: JSON.stringify(values),
      });
      reset({ email: "", consent: false });
      setFeedback({
        message: "Your subscription preference has been recorded.",
        isError: false,
      });
    } catch (error) {
      setFeedback({
        message:
          error instanceof Error
            ? error.message
            : "We could not save your subscription. Please try again.",
        isError: true,
      });
    }
  }

  return (
    <form
      className="space-y-3"
      onSubmit={handleSubmit(submit)}
      aria-label="Newsletter subscription"
      noValidate
    >
      <label className="text-sm font-medium" htmlFor="newsletter-email">
        Occasional notes from CaterPro
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          {...register("email")}
          id="newsletter-email"
          type="email"
          autoComplete="email"
          placeholder="Your email address"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "newsletter-email-error" : undefined}
        />
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Subscribe"}
        </Button>
      </div>
      {errors.email && (
        <p
          className="text-destructive text-xs"
          id="newsletter-email-error"
          role="alert"
        >
          Enter a valid email address.
        </p>
      )}
      <label className="text-muted-foreground flex items-start gap-2 text-xs leading-5">
        <input
          {...register("consent")}
          type="checkbox"
          className="border-input text-primary focus-visible:ring-ring accent-primary mt-0.5 size-4 shrink-0 rounded focus-visible:ring-2"
          aria-invalid={Boolean(errors.consent)}
          aria-describedby={
            errors.consent ? "newsletter-consent-error" : undefined
          }
        />
        <span>
          I agree to have my email stored for CaterPro newsletter updates.
        </span>
      </label>
      {errors.consent && (
        <p
          className="text-destructive text-xs"
          id="newsletter-consent-error"
          role="alert"
        >
          Please confirm your subscription.
        </p>
      )}
      {feedback && (
        <p
          className={`text-sm ${feedback.isError ? "text-destructive" : "text-primary"}`}
          role={feedback.isError ? "alert" : "status"}
          aria-live="polite"
        >
          {feedback.message}
        </p>
      )}
    </form>
  );
}
