import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContainer } from "@/components/layout/containers";
import { Skeleton } from "@/components/ui/skeleton";
import { PackageCatalog } from "@/features/public-catalog/package-catalog";

export const metadata: Metadata = {
  title: "Catering services and packages",
  description:
    "Search published CaterPro catering packages by category and per-person price.",
  openGraph: {
    title: "Catering services | CaterPro",
    description:
      "Compare published catering packages, menus and per-person prices.",
  },
};

function CatalogFallback() {
  return (
    <main id="main-content" className="py-section flex-1">
      <PageContainer className="space-y-8">
        <Skeleton className="h-12 w-3/4 max-w-xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="aspect-[4/3] rounded-[1.4rem]" />
          ))}
        </div>
      </PageContainer>
    </main>
  );
}

export default function PackagesPage() {
  return (
    <Suspense fallback={<CatalogFallback />}>
      <PackageCatalog />
    </Suspense>
  );
}
