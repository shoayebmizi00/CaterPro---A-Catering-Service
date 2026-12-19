import { PageContainer } from "@/components/layout/containers";
import { Skeleton } from "@/components/ui/skeleton";

export default function PackagesLoading() {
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
