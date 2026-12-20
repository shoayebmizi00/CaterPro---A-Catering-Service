import { Suspense } from "react";
import { ResponsiveGrid } from "@/components/layout/containers";
import { Skeleton } from "@/components/ui/skeleton";
import { PackageCatalog } from "@/features/public-catalog/package-catalog";

function CustomerPackagesFallback() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading packages">
      <Skeleton className="h-10 w-2/3 max-w-md" />
      <Skeleton className="h-36 w-full rounded-2xl" />
      <ResponsiveGrid columns={3}>
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="space-y-4">
            <Skeleton className="aspect-[4/3] rounded-[1.4rem]" />
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </ResponsiveGrid>
    </div>
  );
}

export default function CustomerPackagesPage() {
  return (
    <Suspense fallback={<CustomerPackagesFallback />}>
      <PackageCatalog embedded />
    </Suspense>
  );
}
