import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { PageContainer } from "@/components/layout/containers";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main-content" className="flex flex-1 items-center py-20">
      <PageContainer className="max-w-reading">
        <div className="flex items-center gap-3">
          <BrandLogo alt="" sizes="40px" className="size-10" />
          <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
            404 · Page not found
          </p>
        </div>
        <h1 className="font-display mt-4 text-4xl tracking-tight sm:text-5xl">
          This gathering isn’t here.
        </h1>
        <p className="text-muted-foreground mt-4 max-w-lg text-sm leading-6">
          The link may be outdated, or the page may have moved. Let’s find your
          way back.
        </p>
        <Link className={buttonVariants({ className: "mt-7" })} href="/">
          <ArrowLeft aria-hidden="true" />
          Back to CaterPro
        </Link>
      </PageContainer>
    </main>
  );
}
