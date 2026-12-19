import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, HandHeart, ListChecks, Utensils } from "lucide-react";
import {
  PageContainer,
  ResponsiveGrid,
  SectionHeader,
} from "@/components/layout/containers";
import { Reveal } from "@/components/motion/reveal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const principles = [
  {
    icon: Utensils,
    title: "Food brings people together",
    description:
      "CaterPro puts menus and catering packages at the center of the planning experience.",
  },
  {
    icon: ListChecks,
    title: "Clear details build confidence",
    description:
      "Published packages show their menus, guest minimums and per-person prices before you enquire.",
  },
  {
    icon: HandHeart,
    title: "Care continues through the event",
    description:
      "The platform is designed to connect customers with catering partners from the first request through event progress.",
  },
];

export const metadata: Metadata = {
  title: "About CaterPro",
  description:
    "Learn how CaterPro connects people planning gatherings with catering businesses and clear package details.",
  openGraph: {
    title: "About CaterPro",
    description:
      "A thoughtful place to explore catering packages and plan meaningful gatherings.",
  },
};

export default function AboutPage() {
  return (
    <main id="main-content" className="flex-1">
      <section className="bg-brand-forest text-primary-foreground py-section">
        <PageContainer>
          <Reveal className="max-w-3xl">
            <p className="text-primary-foreground/70 text-xs font-semibold tracking-[0.2em] uppercase">
              About CaterPro
            </p>
            <h1 className="font-display mt-5 text-5xl leading-tight tracking-tight sm:text-6xl">
              Good gatherings deserve thoughtful planning.
            </h1>
            <p className="text-primary-foreground/75 mt-6 max-w-2xl text-base leading-7 sm:text-lg sm:leading-8">
              CaterPro is a platform for discovering catering packages and
              connecting customers with the businesses that prepare them. Clear
              menus and pricing help make the first decisions easier.
            </p>
          </Reveal>
        </PageContainer>
      </section>

      <section className="py-section">
        <PageContainer>
          <SectionHeader
            eyebrow="What brings us together"
            title="A considered connection between hosts and caterers."
            description="CaterPro brings public package details and event planning into one straightforward experience."
          />
          <ResponsiveGrid columns={3}>
            {principles.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="border-border border-l pl-5 sm:pl-6"
              >
                <Icon
                  aria-hidden="true"
                  className="text-brand-forest"
                  size={22}
                />
                <h2 className="font-display mt-4 text-2xl tracking-tight">
                  {title}
                </h2>
                <p className="text-muted-foreground mt-3 text-sm leading-6">
                  {description}
                </p>
              </article>
            ))}
          </ResponsiveGrid>
        </PageContainer>
      </section>

      <section className="border-border bg-card/60 py-section border-y">
        <PageContainer className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
              A clearer way to start
            </p>
            <h2 className="font-display mt-3 text-3xl tracking-tight sm:text-4xl">
              Explore packages at your own pace.
            </h2>
            <p className="text-muted-foreground mt-3 text-sm leading-6 sm:text-base">
              Browse published catering services, compare the details, and
              contact us if you have a question about a package or partnership.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className={buttonVariants({ size: "lg" })} href="/packages">
              Explore services <ArrowRight aria-hidden="true" />
            </Link>
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
              href="/contact"
            >
              Contact CaterPro
            </Link>
          </div>
        </PageContainer>
      </section>
    </main>
  );
}
