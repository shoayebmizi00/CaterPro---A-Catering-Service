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
import { BrandLogo } from "@/components/layout/brand-logo";
import { PageContainer, SectionHeader } from "@/components/layout/containers";
import { Reveal } from "@/components/motion/reveal";
import { CatalogSections } from "@/features/public-catalog/catalog-sections";
import { CustomerTestimonials } from "@/features/reviews/testimonials-section";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PublicAssistantLauncher } from "@/features/ai-assistant/public-assistant-launcher";

const heroImage =
  "https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=1800&q=85";

const heroPromises = [
  "Per-person pricing",
  "Verified catering partners",
  "Progress tracked end to end",
];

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
      "Payment opens only after an event is marked Completed. Secure SSLCommerz checkout marks your booking Paid only after the provider confirms payment.",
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
    <main id="main-content" className="flex-1 overflow-hidden">
      <PublicAssistantLauncher />

      <section className="relative isolate overflow-hidden pt-8 pb-16 sm:pt-12 sm:pb-20 lg:pt-16 lg:pb-24">
        <div
          aria-hidden="true"
          className="bg-brand-gold/15 pointer-events-none absolute -top-24 -left-24 -z-10 size-96 rounded-full blur-3xl"
        />
        <div
          aria-hidden="true"
          className="bg-brand-sage/25 pointer-events-none absolute top-1/3 -right-28 -z-10 size-[28rem] rounded-full blur-3xl"
        />

        <PageContainer>
          <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
            <Reveal className="flex flex-col justify-center">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="bg-brand-terracotta h-px w-10"
                />
                <p className="text-brand-forest text-[11px] font-semibold tracking-[0.24em] uppercase">
                  Catering, with intention
                </p>
              </div>

              <h1 className="font-display mt-5 max-w-[13ch] text-[2.9rem] leading-[0.98] tracking-[-0.025em] sm:text-6xl lg:text-[4.45rem] xl:text-[5rem]">
                A little more{" "}
                <span className="text-brand-terracotta italic">care,</span> in
                every course.
              </h1>

              <p className="text-muted-foreground mt-6 max-w-lg text-base leading-7 sm:text-lg sm:leading-8">
                Bring your people together around food worth remembering.
                Discover thoughtful menus and clear package prices for your next
                gathering.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "w-full justify-center sm:w-auto",
                  )}
                  href="/packages"
                >
                  Explore Catering Services <ArrowRight aria-hidden="true" />
                </Link>
                <Link
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "bg-card/70 w-full justify-center sm:w-auto",
                  )}
                  href="/contact?subject=Become%20a%20Catering%20Partner"
                >
                  Become a Catering Partner
                </Link>
              </div>

              <ul className="border-border/80 text-muted-foreground mt-10 grid max-w-lg gap-3 border-t pt-6 text-[13px] leading-5 sm:grid-cols-3 sm:gap-4">
                {heroPromises.map((promise) => (
                  <li key={promise} className="flex items-start gap-2">
                    <span className="bg-brand-forest-soft text-brand-forest mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full">
                      <Check aria-hidden="true" size={11} strokeWidth={3} />
                    </span>
                    <span>{promise}</span>
                  </li>
                ))}
              </ul>

              <a
                href="#featured-packages"
                className="text-muted-foreground hover:text-foreground group mt-8 inline-flex min-h-11 w-fit items-center gap-2 text-sm transition-colors"
              >
                See what’s on the table
                <ArrowDown
                  aria-hidden="true"
                  size={16}
                  className="transition-transform duration-300 group-hover:translate-y-0.5"
                />
              </a>
            </Reveal>

            <Reveal delay={0.12} className="relative">
              <div
                aria-hidden="true"
                className="border-brand-gold/45 absolute -inset-2 rotate-[1.2deg] rounded-[2.4rem] border sm:-inset-3"
              />
              <div className="bg-brand-forest-soft shadow-lifted relative h-[26rem] overflow-hidden rounded-[2.15rem] sm:h-[34rem] lg:h-[40rem]">
                <Image
                  src={heroImage}
                  alt="An abundant, beautifully set table ready for a gathering"
                  fill
                  preload
                  sizes="(max-width: 1024px) 100vw, 46vw"
                  className="object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-linear-to-t from-black/80 via-black/15 to-black/10"
                />
                <div className="bg-background/90 text-foreground shadow-soft absolute top-5 left-5 flex items-center gap-2 rounded-full border border-white/30 px-3 py-2 text-xs font-medium backdrop-blur-md sm:top-7 sm:left-7">
                  <span className="bg-brand-gold flex size-6 items-center justify-center rounded-full">
                    <Check
                      aria-hidden="true"
                      className="text-[#18362a]"
                      size={14}
                    />
                  </span>
                  Made for meaningful moments
                </div>
                <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-white/15 bg-black/55 p-5 text-white shadow-[0_20px_50px_-24px_rgba(0,0,0,0.7)] backdrop-blur-md sm:inset-x-7 sm:bottom-7 sm:p-7">
                  <p className="text-[11px] font-semibold tracking-[0.2em] text-white/70 uppercase">
                    Gather beautifully
                  </p>
                  <p className="font-display mt-2 max-w-md text-2xl leading-[1.15] sm:text-3xl">
                    Every table has a story. Let’s make yours feel special.
                  </p>
                </div>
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

          <ol className="relative grid gap-9 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-11 lg:grid-cols-4 lg:gap-0">
            <span
              aria-hidden="true"
              className="from-brand-gold/60 via-brand-sage to-brand-terracotta/60 absolute top-7 right-[12.5%] left-[12.5%] hidden h-px bg-linear-to-r lg:block"
            />
            {journey.map(({ icon: Icon, title, description }, index) => (
              <li
                key={title}
                className="relative flex flex-col items-start lg:items-center lg:px-5 lg:text-center"
              >
                <span className="bg-brand-forest text-primary-foreground ring-background shadow-soft relative z-10 flex size-14 shrink-0 items-center justify-center rounded-full ring-8">
                  <Icon aria-hidden="true" size={21} />
                </span>
                <p className="text-brand-forest mt-6 text-[11px] font-semibold tracking-[0.2em] uppercase">
                  Step 0{index + 1}
                </p>
                <h3 className="font-display mt-2.5 max-w-[15rem] text-2xl leading-tight tracking-tight">
                  {title}
                </h3>
                <p className="text-muted-foreground mt-2.5 max-w-[17rem] text-sm leading-6">
                  {description}
                </p>
              </li>
            ))}
          </ol>
        </PageContainer>
      </section>

      <section className="border-border bg-card/50 py-section border-y">
        <PageContainer>
          <SectionHeader
            eyebrow="Why CaterPro"
            title="Thoughtful details make planning easier."
            description="See the information you need before deciding what feels right for your gathering."
          />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {advantages.map(({ icon: Icon, title, description }, index) => {
              const featured = index === 0;

              return (
                <article
                  key={title}
                  className={cn(
                    "group rounded-card relative flex flex-col overflow-hidden border p-6 transition-[border-color,box-shadow,transform] duration-300 sm:p-7",
                    featured
                      ? "bg-brand-forest text-primary-foreground shadow-lifted border-transparent md:col-span-2 lg:row-span-2 lg:justify-between lg:p-9"
                      : "border-border/80 bg-background/80 hover:border-brand-gold/50 hover:shadow-soft hover:-translate-y-0.5",
                  )}
                >
                  {featured && (
                    <ShieldCheck
                      aria-hidden="true"
                      className="text-primary-foreground/10 pointer-events-none absolute -right-6 -bottom-6 size-56"
                    />
                  )}
                  <span
                    className={cn(
                      "relative flex size-11 items-center justify-center rounded-full",
                      featured
                        ? "bg-primary-foreground/12 text-primary-foreground"
                        : "bg-brand-forest-soft text-brand-forest",
                    )}
                  >
                    <Icon aria-hidden="true" size={20} />
                  </span>
                  <div className="relative mt-6">
                    <h3
                      className={cn(
                        "font-display tracking-tight",
                        featured
                          ? "max-w-[14ch] text-3xl leading-[1.08] sm:text-4xl"
                          : "text-2xl leading-tight",
                      )}
                    >
                      {title}
                    </h3>
                    <p
                      className={cn(
                        "mt-3 text-sm leading-6",
                        featured
                          ? "text-primary-foreground/75 max-w-md sm:text-base sm:leading-7"
                          : "text-muted-foreground",
                      )}
                    >
                      {description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </PageContainer>
      </section>

      <CustomerTestimonials />

      <section className="py-section">
        <PageContainer>
          <div className="bg-brand-forest text-primary-foreground shadow-lifted relative isolate overflow-hidden rounded-[2.25rem] px-6 py-12 sm:px-10 sm:py-16 lg:px-16 lg:py-20">
            <div
              aria-hidden="true"
              className="border-primary-foreground/10 absolute -top-24 -right-16 size-72 rounded-full border"
            />
            <div
              aria-hidden="true"
              className="border-primary-foreground/10 absolute -top-10 right-2 size-48 rounded-full border"
            />
            <BrandLogo
              alt=""
              sizes="320px"
              className="pointer-events-none absolute -right-10 -bottom-12 size-64 opacity-15 grayscale sm:size-80"
            />
            <div className="relative max-w-3xl">
              <p className="text-primary-foreground/75 flex items-center gap-3 text-[11px] font-semibold tracking-[0.22em] uppercase">
                <span
                  aria-hidden="true"
                  className="bg-primary-foreground/40 h-px w-8"
                />
                For catering businesses
              </p>
              <h2 className="font-display mt-4 text-4xl leading-[1.04] tracking-tight sm:text-5xl lg:text-6xl">
                Bring your craft to the table.
              </h2>
              <p className="text-primary-foreground/80 mt-5 max-w-xl text-sm leading-7 sm:text-base">
                Interested in offering your catering packages through CaterPro?
                Tell us about your business and our team can follow up.
              </p>
              <Link
                className={cn(
                  buttonVariants({ variant: "secondary", size: "lg" }),
                  "bg-background text-foreground hover:bg-background/90 mt-8",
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
