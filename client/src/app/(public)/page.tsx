import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardList,
  CreditCard,
  Leaf,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { PageContainer, SectionHeader } from "@/components/layout/containers";
import { Reveal } from "@/components/motion/reveal";
import { CatalogSections } from "@/features/public-catalog/catalog-sections";
import { CustomerTestimonials } from "@/features/reviews/testimonials-section";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PublicAssistantLauncher } from "@/features/ai-assistant/public-assistant-launcher";

const heroImage =
  "https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=1800&q=85";

const journey = [
  {
    icon: ClipboardList,
    title: "Explore packages",
    description:
      "Compare published menus, guest minimums and clear per-person prices.",
  },
  {
    icon: CalendarDays,
    title: "Share your event details",
    description:
      "Choose the package that suits your gathering and provide the event information.",
  },
  {
    icon: Check,
    title: "Receive booking confirmation",
    description:
      "Your catering manager reviews the request and confirms the next steps.",
  },
  {
    icon: UsersRound,
    title: "Enjoy the gathering",
    description:
      "Follow the event progress and focus on being with your guests.",
  },
];

const advantages = [
  {
    icon: ShieldCheck,
    title: "Verified Catering Partners",
    description:
      "Every manager account is reviewed and approved by CaterPro administration before publishing menus.",
  },
  {
    icon: Leaf,
    title: "Flexible Catering Packages",
    description:
      "Compare distinct menus, guest-count ranges, and included dishes for different kinds of gatherings.",
  },
  {
    icon: ClipboardList,
    title: "Transparent Pricing",
    description:
      "See clear per-person prices in BDT and a server-calculated event total before you submit a request.",
  },
  {
    icon: CalendarDays,
    title: "Easy Booking Management",
    description:
      "Request a date, track confirmation and event progress, and manage everything from one dashboard.",
  },
  {
    icon: CreditCard,
    title: "Secure Online Payments",
    description:
      "Payment opens only after an event is marked Completed, with provider-verified status — online checkout is not connected yet.",
  },
];

export const metadata: Metadata = {
  title: "Catering services for gatherings",
  description:
    "Discover catering packages, compare per-person prices, and plan a gathering with CaterPro.",
  openGraph: {
    title: "CaterPro | Gather beautifully",
    description:
      "Discover catering packages and plan your next gathering with care.",
    images: [{ url: heroImage, alt: "A beautifully prepared catering table" }],
  },
};

export default function Home() {
  return (
    <main id="main-content" className="flex-1">
      <PublicAssistantLauncher />
      <section className="py-8 sm:py-12 lg:py-16">
        <PageContainer>
          <div className="grid items-stretch gap-8 lg:grid-cols-[0.88fr_1.12fr] lg:gap-12">
            <Reveal className="flex flex-col justify-center py-8 sm:py-12 lg:py-16">
              <p className="text-brand-forest text-xs font-semibold tracking-[0.2em] uppercase">
                Catering, with intention
              </p>
              <h1 className="font-display mt-5 max-w-xl text-5xl leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
                A little more care, in every course.
              </h1>
              <p className="text-muted-foreground mt-6 max-w-lg text-base leading-7 sm:text-lg sm:leading-8">
                Bring your people together around food worth remembering.
                Discover thoughtful menus and clear package prices for your next
                gathering.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  className={buttonVariants({ size: "lg" })}
                  href="/packages"
                >
                  Explore Catering Services <ArrowRight aria-hidden="true" />
                </Link>
                <Link
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "lg" }),
                    "text-foreground",
                  )}
                  href="/contact?subject=Become%20a%20Catering%20Partner"
                >
                  Become a Catering Partner
                </Link>
              </div>
              <a
                href="#featured-packages"
                className="text-muted-foreground mt-10 inline-flex min-h-11 w-fit items-center gap-2 text-sm"
              >
                See what’s on the table{" "}
                <ArrowDown aria-hidden="true" size={16} />
              </a>
            </Reveal>

            <Reveal
              delay={0.12}
              className="relative min-h-[25rem] sm:min-h-[34rem]"
            >
              <div className="bg-brand-forest-soft shadow-lifted absolute inset-0 overflow-hidden rounded-[2rem]">
                <Image
                  src={heroImage}
                  alt="An abundant, beautifully set table ready for a gathering"
                  fill
                  preload
                  sizes="(max-width: 1024px) 100vw, 56vw"
                  className="object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent"
                />
              </div>
              <div className="bg-background/90 text-foreground shadow-soft absolute top-5 left-5 flex items-center gap-2 rounded-full border border-white/30 px-3 py-2 text-xs font-medium backdrop-blur-md sm:top-7 sm:left-7">
                <span className="bg-brand-gold flex size-6 items-center justify-center rounded-full">
                  <Check
                    aria-hidden="true"
                    className="text-brand-forest"
                    size={14}
                  />
                </span>
                Made for meaningful moments
              </div>
              <div className="bg-foreground/70 shadow-soft absolute right-5 bottom-5 left-5 rounded-2xl border border-white/20 p-5 text-white backdrop-blur-md sm:right-7 sm:bottom-7 sm:left-7 sm:p-7">
                <p className="text-xs font-medium tracking-[0.18em] text-white/75 uppercase">
                  Gather beautifully
                </p>
                <p className="font-display mt-2 max-w-md text-2xl leading-tight sm:text-3xl">
                  Every table has a story. Let’s make yours feel special.
                </p>
              </div>
            </Reveal>
          </div>
        </PageContainer>
      </section>

      <div id="featured-packages" className="scroll-mt-24">
        <CatalogSections />
      </div>

      <section className="py-section">
        <PageContainer>
          <SectionHeader
            eyebrow="A simple way to start"
            title="From first thought to the day itself."
            description="A clear path keeps planning focused on what matters: the people coming together."
          />
          <ol className="border-border grid gap-0 border-y sm:grid-cols-2 lg:grid-cols-4">
            {journey.map(({ icon: Icon, title, description }, index) => (
              <li
                key={title}
                className="border-border flex gap-4 border-b py-6 last:border-b-0 sm:gap-0 sm:border-r sm:px-5 sm:py-7 sm:last:border-r-0 lg:flex-col lg:gap-5 lg:px-6 lg:first:pl-0 lg:last:pr-0 sm:[&:nth-last-child(-n+2)]:border-b-0"
              >
                <span className="bg-brand-forest-soft text-brand-forest flex size-11 shrink-0 items-center justify-center rounded-full">
                  <Icon aria-hidden="true" size={19} />
                </span>
                <div>
                  <p className="text-brand-forest text-xs font-semibold tracking-[0.14em] uppercase">
                    Step {index + 1}
                  </p>
                  <h3 className="font-display mt-2 text-2xl tracking-tight">
                    {title}
                  </h3>
                  <p className="text-muted-foreground mt-2 text-sm leading-6">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </PageContainer>
      </section>

      <section className="border-border bg-card/60 py-section border-y">
        <PageContainer>
          <SectionHeader
            eyebrow="Why CaterPro"
            title="Thoughtful details make planning easier."
            description="See the information you need before deciding what feels right for your gathering."
          />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-5">
            {advantages.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="border-border border-l pl-5 sm:pl-6"
              >
                <Icon
                  aria-hidden="true"
                  className="text-brand-forest"
                  size={21}
                />
                <h3 className="font-display mt-4 text-2xl tracking-tight">
                  {title}
                </h3>
                <p className="text-muted-foreground mt-2 text-sm leading-6">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </PageContainer>
      </section>

      <CustomerTestimonials />

      <section className="py-section">
        <PageContainer>
          <div className="bg-brand-forest text-primary-foreground relative overflow-hidden rounded-[2rem] px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
            <div className="absolute -top-20 right-0 size-64 rounded-full border border-white/10 sm:right-12" />
            <div className="absolute -top-8 right-12 size-40 rounded-full border border-white/10 sm:right-24" />
            <div className="relative max-w-2xl">
              <p className="text-primary-foreground/70 text-xs font-semibold tracking-[0.2em] uppercase">
                For catering businesses
              </p>
              <h2 className="font-display mt-4 text-4xl leading-tight tracking-tight sm:text-5xl">
                Bring your craft to the table.
              </h2>
              <p className="text-primary-foreground/75 mt-4 max-w-xl text-sm leading-6 sm:text-base">
                Interested in offering your catering packages through CaterPro?
                Tell us about your business and our team can follow up.
              </p>
              <Link
                className={cn(
                  buttonVariants({ variant: "secondary", size: "lg" }),
                  "bg-background text-foreground hover:bg-background/90 mt-7",
                )}
                href="/contact?subject=Become%20a%20Catering%20Partner"
              >
                Contact us about partnering <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </PageContainer>
      </section>
    </main>
  );
}
