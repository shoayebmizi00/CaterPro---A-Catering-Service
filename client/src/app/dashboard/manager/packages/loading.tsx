import { Skeleton } from "@/components/ui/skeleton";

export default function ManagerPackagesLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading packages">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-3">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-5 w-full max-w-xl" />
        </div>
        <Skeleton className="h-11 w-36" />
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <Skeleton className="h-11" />
        <Skeleton className="h-11" />
      </div>
      <div className="space-y-3">
        {[0, 1, 2].map((item) => (
          <Skeleton className="h-28 rounded-2xl" key={item} />
        ))}
      </div>
    </div>
  );
}
