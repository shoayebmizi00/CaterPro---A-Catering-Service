import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Check,
  Heart,
  Leaf,
  Sparkles,
} from "lucide-react";
import { PageContainer, ResponsiveGrid } from "@/components/layout/containers";
import { Reveal } from "@/components/motion/reveal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const imageStyle = {
  backgroundImage:
    "linear-gradient(180deg, rgb(20 39 30 / 4%) 28%, rgb(20 39 30 / 64%) 100%), url('https://images.unsplash.com/photo-1555244162-803834f70033?auto=format&fit=crop&w=1600&q=85')",
};

const principles = [
  {
    icon: Leaf,
    title: "Rooted in good food",
    description:
      "A thoughtful menu sets the tone long before the first toast is made.",
  },
  {
    icon: Heart,
    title: "Made for your people",
    description:
      "The best gatherings feel personal, relaxed, and entirely your own.",
  },
  {
    icon: Sparkles,
    title: "Considered in every detail",
    description:
      "From the first idea to the final plate, care belongs in the plan.",
  },
];

export default function Home() {
  return (
    <main className="flex-1">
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
                CaterPro is a calmer place to begin planning a gathering that
                feels like yours.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  className={buttonVariants({ size: "lg" })}
                  href="/register"
                >
                  Start planning <ArrowRight aria-hidden="true" />
                </Link>
                <Link
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "lg" }),
                    "text-foreground",
                  )}
                  href="#our-approach"
                >
                  Our approach <ArrowDown aria-hidden="true" />
                </Link>
              </div>
              <div className="text-muted-foreground mt-10 flex items-center gap-3 text-sm">
                <span className="bg-brand-gold/65 block h-px w-9" />
                Good gatherings begin with good company.
              </div>
            </Reveal>

            <Reveal
              delay={0.12}
              className="relative min-h-[25rem] sm:min-h-[34rem]"
            >
              <div
                className="bg-brand-forest shadow-lifted absolute inset-0 overflow-hidden rounded-[2rem] bg-cover bg-center"
                role="img"
                aria-label="An abundant, beautifully set table ready for a gathering"
                style={imageStyle}
              />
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

      <section
        id="our-approach"
        className="border-border bg-card/65 py-section border-y"
      >
        <PageContainer>
          <Reveal>
            <div className="max-w-reading mx-auto mb-10 text-center sm:mb-14">
              <p className="text-brand-forest text-xs font-semibold tracking-[0.2em] uppercase">
                Our point of view
              </p>
              <h2 className="font-display mt-4 text-4xl tracking-tight sm:text-5xl">
                The details make the feeling.
              </h2>
              <p className="text-muted-foreground mt-4 text-base leading-7">
                A good gathering is never only about what’s on the table. It’s
                about the care behind it, and the people around it.
              </p>
            </div>
          </Reveal>

          <ResponsiveGrid columns={3}>
            {principles.map(({ icon: Icon, title, description }, index) => (
              <Reveal key={title} delay={index * 0.08}>
                <article className="border-border bg-background rounded-card h-full border p-6 transition-transform duration-300 hover:-translate-y-1 sm:p-7">
                  <span className="bg-brand-forest-soft text-brand-forest flex size-11 items-center justify-center rounded-full">
                    <Icon aria-hidden="true" size={19} />
                  </span>
                  <h3 className="font-display mt-5 text-2xl tracking-tight">
                    {title}
                  </h3>
                  <p className="text-muted-foreground mt-3 text-sm leading-6">
                    {description}
                  </p>
                </article>
              </Reveal>
            ))}
          </ResponsiveGrid>
        </PageContainer>
      </section>

      <section className="py-section">
        <PageContainer>
          <Reveal>
            <div className="bg-brand-forest text-primary-foreground relative overflow-hidden rounded-[2rem] px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
              <div className="absolute -top-20 right-0 size-64 rounded-full border border-white/10 sm:right-12" />
              <div className="absolute -top-8 right-12 size-40 rounded-full border border-white/10 sm:right-24" />
              <div className="relative max-w-2xl">
                <p className="text-primary-foreground/70 text-xs font-semibold tracking-[0.2em] uppercase">
                  Your next gathering starts here
                </p>
                <h2 className="font-display mt-4 text-4xl leading-tight tracking-tight sm:text-5xl">
                  Make room for a little more together.
                </h2>
                <p className="text-primary-foreground/75 mt-4 max-w-xl text-sm leading-6 sm:text-base">
                  Start with an idea, a date, or simply the people you want
                  around the table.
                </p>
                <Link
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "lg" }),
                    "bg-background text-foreground hover:bg-background/90 mt-7",
                  )}
                  href="/register"
                >
                  Create your account <ArrowRight aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Reveal>
        </PageContainer>
      </section>
    </main>
  );
}
