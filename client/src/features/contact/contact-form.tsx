"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { publicApiRequest } from "@/lib/api-client";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email: z.email(),
  subject: z.string().trim().min(3, "Add a short subject.").max(120),
  message: z.string().trim().min(20, "Add at least 20 characters.").max(3000),
});

type ContactValues = z.infer<typeof contactSchema>;

export function ContactForm() {
  const searchParams = useSearchParams();
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: "",
      email: "",
      subject: searchParams.get("subject") ?? "",
      message: "",
    },
  });

  async function submit(values: ContactValues) {
    setSubmitted(false);
    setSubmitError("");
    try {
      await publicApiRequest<{ id: string }>("/contact", {
        method: "POST",
        body: JSON.stringify(values),
      });
      reset({ name: "", email: "", subject: "", message: "" });
      setSubmitted(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "We could not send your message. Please try again.",
      );
    }
  }

  return (
    <section className="border-border bg-card rounded-card shadow-soft w-full max-w-2xl border p-6 sm:p-9">
      <h2 className="font-display text-3xl tracking-tight">
        Send us a message
      </h2>
      <p className="text-muted-foreground mt-2 text-sm leading-6">
        Your message is stored in a private record for Admin review.
      </p>

      <form
        className="mt-7 space-y-5"
        onSubmit={handleSubmit(submit)}
        noValidate
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id="contact-name"
            label="Your name"
            error={errors.name?.message}
          >
            <Input
              {...register("name")}
              id="contact-name"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "contact-name-error" : undefined}
            />
          </FormField>
          <FormField
            id="contact-email"
            label="Email address"
            error={errors.email ? "Enter a valid email address." : undefined}
          >
            <Input
              {...register("email")}
              id="contact-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? "contact-email-error" : undefined
              }
            />
          </FormField>
        </div>
        <FormField
          id="contact-subject"
          label="Subject"
          error={errors.subject?.message}
        >
          <Input
            {...register("subject")}
            id="contact-subject"
            maxLength={120}
            aria-invalid={Boolean(errors.subject)}
            aria-describedby={
              errors.subject ? "contact-subject-error" : undefined
            }
          />
        </FormField>
        <FormField
          id="contact-message"
          label="Your message"
          description="Please don’t include payment card details or other sensitive information."
          error={errors.message?.message}
        >
          <Textarea
            {...register("message")}
            id="contact-message"
            rows={6}
            maxLength={3000}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={
              errors.message ? "contact-message-error" : undefined
            }
          />
        </FormField>
        {submitError && (
          <p className="text-destructive text-sm" role="alert">
            {submitError}
          </p>
        )}
        {submitted && (
          <p className="text-primary text-sm" role="status" aria-live="polite">
            Your message has been received. The CaterPro team can now review it.
          </p>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send message"}
        </Button>
      </form>
    </section>
  );
}
