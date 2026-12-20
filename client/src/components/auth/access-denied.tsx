import Link from "next/link";
import { ArrowRight, Home, ShieldAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AccessRole = "admin" | "manager" | "customer";

const accessCopy: Record<AccessRole, { title: string; description: string }> = {
  admin: {
    title: "Administrator access required",
    description:
      "Platform administration is available only to authorized Admin accounts.",
  },
  manager: {
    title: "Manager access required",
    description:
      "Package management is available only to active Catering Managers.",
  },
  customer: {
    title: "Customer access required",
    description:
      "Customer booking history is available only to the Customer who submitted each request.",
  },
};

export function AccessDenied({
  role,
  className,
}: {
  role?: AccessRole;
  className?: string;
}) {
  const copy = role
    ? accessCopy[role]
    : {
        title: "You don’t have access to this page",
        description:
          "This area is restricted to a different CaterPro account role. Sign in with an authorized account or return to your own dashboard.",
      };

  return (
    <section
      className={cn(
        "border-border bg-card mx-auto w-full max-w-xl rounded-2xl border p-6 sm:p-8",
        className,
      )}
      aria-labelledby="access-denied-heading"
    >
      <div className="bg-brand-burgundy/10 text-brand-burgundy flex size-12 items-center justify-center rounded-full">
        <ShieldAlert aria-hidden="true" size={22} />
      </div>
      <p className="text-brand-burgundy mt-5 text-xs font-semibold tracking-[0.18em] uppercase">
        Access restricted
      </p>
      <h1
        id="access-denied-heading"
        className="font-display mt-3 text-3xl leading-tight tracking-tight sm:text-4xl"
      >
        {copy.title}
      </h1>
      <p className="text-muted-foreground mt-3 text-sm leading-6" role="alert">
        {copy.description}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/dashboard" className={buttonVariants()}>
          Go to my dashboard <ArrowRight aria-hidden="true" />
        </Link>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          <Home aria-hidden="true" /> Home
        </Link>
        <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
          Sign in with another account
        </Link>
      </div>
    </section>
  );
}
