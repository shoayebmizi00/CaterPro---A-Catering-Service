import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/layout/containers";
import { Skeleton } from "@/components/ui/skeleton";
import { ContactForm } from "@/features/contact/contact-form";

export const metadata: Metadata = {
  title: "Contact CaterPro",
  description:
    "Send CaterPro a question about catering packages, events or becoming a partner.",
  openGraph: {
    title: "Contact CaterPro",
    description:
      "Send a message to the CaterPro team about packages, events or partnerships.",
  },
};

function ContactFormFallback() {
  return (
    <div className="border-border bg-card rounded-card w-full max-w-2xl space-y-5 border p-6 sm:p-9">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-11 w-36" />
    </div>
  );
}

export default function ContactPage() {
  return (
    <main id="main-content" className="py-section flex-1">
      <PageContainer>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="max-w-md">
            <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
              Contact
            </p>
            <h1 className="font-display mt-4 text-4xl leading-tight tracking-tight sm:text-5xl">
              What can we help you plan?
            </h1>
            <p className="text-muted-foreground mt-4 text-base leading-7">
              Send a note about a package, an upcoming event, or a catering
              partnership. Your message will be available to authorized CaterPro
              Admins for review.
            </p>
            <p className="text-muted-foreground border-brand-gold mt-5 border-l pl-4 text-sm leading-6">
              Prefer to write it down? Use this form so your question reaches
              the team with all the event details in one place. Published email,
              phone, and address details appear in the site footer when the
              platform has configured them.
            </p>
          </div>
          <Suspense fallback={<ContactFormFallback />}>
            <ContactForm />
          </Suspense>
        </div>
      </PageContainer>
    </main>
  );
}
