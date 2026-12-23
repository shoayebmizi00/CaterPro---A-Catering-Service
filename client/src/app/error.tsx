"use client";

import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/containers";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error("CaterPro route error", error.digest ?? "no-digest");
  }, [error]);

  return (
    <main id="main-content" className="flex flex-1 items-center py-20">
      <PageContainer className="max-w-reading">
        <Link href="/" className="mb-7 inline-flex items-center gap-2.5">
          <BrandLogo alt="" sizes="40px" className="size-10" />
          <span className="font-display text-2xl tracking-tight">CaterPro</span>
        </Link>
        <div className="bg-brand-burgundy/8 text-brand-burgundy flex size-12 items-center justify-center rounded-full">
          <AlertTriangle aria-hidden="true" size={20} />
        </div>
        <h1 className="font-display mt-5 text-3xl tracking-tight">
          Something didn’t go as planned.
        </h1>
        <p className="text-muted-foreground mt-3 max-w-lg text-sm leading-6">
          This page couldn’t finish loading. Your information is safe; try
          again, or return to the CaterPro home page.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button type="button" onClick={reset}>
            Try again
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/")}
          >
            Go home
          </Button>
        </div>
      </PageContainer>
    </main>
  );
}
