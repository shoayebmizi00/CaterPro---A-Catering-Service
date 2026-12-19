import { PageContainer } from "@/components/layout/containers";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main id="main-content" className="flex flex-1 items-center py-16">
      <PageContainer>
        <div className="max-w-reading space-y-4" role="status">
          <span className="sr-only">Loading CaterPro</span>
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-12 w-full max-w-xl" />
          <Skeleton className="h-5 w-full max-w-lg" />
          <Skeleton className="h-5 w-4/5 max-w-md" />
        </div>
      </PageContainer>
    </main>
  );
}
