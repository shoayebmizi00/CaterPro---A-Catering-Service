"use client";

import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Utensils } from "lucide-react";
import {
  PageContainer,
  ResponsiveGrid,
  SectionHeader,
} from "@/components/layout/containers";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { isLocalUploadUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import {
  fetchHomePackageHighlights,
  fetchPublicCategories,
  isSupportedImageUrl,
} from "./api";
import { PackageCard } from "./package-card";

const actionLinkClass =
  "border-border bg-card/70 text-foreground hover:border-brand-gold/60 hover:bg-card inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring";

function categoryTileLayout(index: number, total: number) {
  if (total <= 1) {
    return "min-h-56 sm:col-span-2 lg:col-span-12 lg:min-h-72";
  }
  if (total === 2) {
    return index === 0
      ? "min-h-64 sm:col-span-2 lg:col-span-7 lg:min-h-80"
      : "min-h-64 sm:col-span-2 lg:col-span-5 lg:min-h-80";
  }
  if (total === 3) {
    return index === 0
      ? "min-h-64 sm:col-span-2 lg:col-span-6 lg:row-span-2 lg:min-h-[31rem]"
      : "min-h-52 lg:col-span-6 lg:min-h-60";
  }
  if (total === 4) {
    return index === 0 || index === 3
      ? "min-h-56 lg:col-span-7 lg:row-span-1 lg:min-h-72"
      : "min-h-56 lg:col-span-5 lg:min-h-72";
  }
  if (index === 0) {
    return "min-h-64 sm:col-span-2 lg:col-span-6 lg:row-span-2 lg:min-h-[31rem]";
  }
  if (index <= 4) {
    return "min-h-48 lg:col-span-3 lg:min-h-[14.75rem]";
  }
  return "min-h-52 lg:col-span-4 lg:min-h-60";
}

function CategoryTiles() {
  const categories = useQuery({
    queryKey: ["public-categories"],
    queryFn: ({ signal }) => fetchPublicCategories(signal),
  });

  const categoryList = categories.data?.data ?? [];

  return (
    <section className="border-border/80 bg-card/50 py-section border-y">
      <PageContainer>
        <SectionHeader
          eyebrow="Find your occasion"
          title="A thoughtful menu for every gathering."
          description="Start with the kind of moment you’re planning, then explore the menus made for it."
          action={
            <Link className={actionLinkClass} href="/packages">
              Browse all services <ArrowRight aria-hidden="true" size={16} />
            </Link>
          }
        />
        {categories.isPending ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton
                key={index}
                className={cn(
                  "rounded-[1.75rem]",
                  categoryTileLayout(index, 5),
                )}
                aria-hidden="true"
              />
            ))}
          </div>
        ) : categories.isError ? (
          <ErrorState
            description={categories.error.message}
            action={
              <button
                type="button"
                className="text-foreground text-sm font-medium underline underline-offset-4"
                onClick={() => void categories.refetch()}
              >
                Try again
              </button>
            }
          />
        ) : categoryList.length === 0 ? (
          <EmptyState
            title="New categories are on the way"
            description="There are no active catering categories to show right now."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
            {categoryList.slice(0, 8).map((category, index) => {
              const imageUrl = category.image?.url;
              const hasImage = isSupportedImageUrl(imageUrl);
              const layout = categoryTileLayout(index, categoryList.length);
              const isFeatureTile =
                layout.includes("row-span-2") || layout.includes("col-span-12");

              return (
                <Link
                  key={category.id}
                  href={`/packages?categoryId=${encodeURIComponent(category.id)}`}
                  className={cn(
                    "group focus-visible:ring-ring relative isolate flex flex-col justify-between overflow-hidden rounded-[1.75rem] bg-[linear-gradient(135deg,#18362a_0%,#244b39_55%,#3d5a44_100%)] p-5 text-white ring-1 ring-white/10 transition-transform duration-500 outline-none hover:-translate-y-1 focus-visible:ring-3 sm:p-6",
                    layout,
                  )}
                >
                  {hasImage ? (
                    <>
                      <Image
                        src={imageUrl}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 50vw"
                        className="-z-20 object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        unoptimized={isLocalUploadUrl(imageUrl)}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 via-black/30 to-black/10"
                      />
                    </>
                  ) : (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-12 -right-10 -z-10 size-48 rounded-full border border-white/10"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-2 -right-2 -z-10 size-28 rounded-full border border-white/10"
                      />
                      <Utensils
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-3 -bottom-4 -z-10 size-32 text-white/10"
                      />
                    </>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold tracking-[0.18em] text-white/85 uppercase backdrop-blur-md">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="bg-background/90 text-foreground group-hover:bg-brand-gold flex size-9 items-center justify-center rounded-full backdrop-blur-md transition-colors duration-300 group-hover:text-[#18362a]">
                      <ArrowUpRight aria-hidden="true" size={17} />
                    </span>
                  </div>

                  <div className="mt-8 max-w-lg">
                    <h3
                      className={cn(
                        "font-display leading-[1.04] tracking-tight text-white",
                        isFeatureTile
                          ? "text-3xl sm:text-4xl"
                          : "text-2xl sm:text-[1.7rem]",
                      )}
                    >
                      {category.name}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-white/75">
                      {category.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </PageContainer>
    </section>
  );
}

function FeaturedPackages() {
  const featured = useQuery({
    queryKey: ["home-public-packages"],
    queryFn: ({ signal }) => fetchHomePackageHighlights(signal),
  });

  const featuredPackages = featured.data ?? [];

  return (
    <section className="py-section">
      <PageContainer>
        <SectionHeader
          eyebrow="Catering services"
          title="A few ways to gather beautifully."
          description="Explore published menus from our catering partners. Every listed price is per person."
          action={
            <Link className={actionLinkClass} href="/packages">
              Explore all packages <ArrowRight aria-hidden="true" size={16} />
            </Link>
          }
        />
        {featured.isPending ? (
          <ResponsiveGrid columns={3} className="gap-x-5 gap-y-8 lg:gap-x-6">
            {Array.from({ length: 3 }, (_, index) => (
              <div
                key={index}
                className="border-border/70 bg-card/70 rounded-card border p-3.5"
              >
                <Skeleton className="aspect-[4/3] rounded-[1.15rem]" />
                <div className="space-y-3 px-1.5 pt-4 pb-2">
                  <Skeleton className="h-7 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="mt-5 h-9 w-full rounded-full" />
                </div>
              </div>
            ))}
          </ResponsiveGrid>
        ) : featured.isError ? (
          <ErrorState
            description={featured.error.message}
            action={
              <button
                type="button"
                className="text-foreground text-sm font-medium underline underline-offset-4"
                onClick={() => void featured.refetch()}
              >
                Try again
              </button>
            }
          />
        ) : featuredPackages.length === 0 ? (
          <EmptyState
            title="Catering services are coming soon"
            description="There are no published catering packages available yet. Check back soon as our partners add their menus."
            action={
              <Link
                className="text-foreground text-sm font-medium underline underline-offset-4"
                href="/packages"
              >
                Browse catering services
              </Link>
            }
          />
        ) : (
          <ResponsiveGrid columns={3} className="gap-x-5 gap-y-8 lg:gap-x-6">
            {featuredPackages.slice(0, 3).map((packageItem) => (
              <div
                key={packageItem.id}
                className="border-border/80 bg-card/85 rounded-card hover:border-brand-gold/45 hover:shadow-lifted shadow-soft h-full border p-3.5 transition-[border-color,box-shadow] duration-300"
              >
                <PackageCard package={packageItem} />
              </div>
            ))}
          </ResponsiveGrid>
        )}
      </PageContainer>
    </section>
  );
}

export function CatalogSections() {
  return (
    <>
      <FeaturedPackages />
      <CategoryTiles />
    </>
  );
}
