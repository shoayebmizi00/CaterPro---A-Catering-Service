"use client";

import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Utensils } from "lucide-react";
import {
  PageContainer,
  ResponsiveGrid,
  SectionHeader,
} from "@/components/layout/containers";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { isLocalUploadUrl } from "@/lib/image-url";
import {
  fetchPublicCategories,
  fetchPublicFeaturedPackages,
  isSupportedImageUrl,
} from "./api";
import { PackageCard } from "./package-card";

function CategoryTiles() {
  const categories = useQuery({
    queryKey: ["public-categories"],
    queryFn: ({ signal }) => fetchPublicCategories(signal),
  });

  return (
    <section className="border-border bg-card/60 py-section border-y">
      <PageContainer>
        <SectionHeader
          eyebrow="Find your occasion"
          title="A thoughtful menu for every gathering."
          description="Start with the kind of moment you’re planning, then explore the menus made for it."
          action={
            <Link
              className="text-foreground inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
              href="/packages"
            >
              Browse all services <ArrowRight aria-hidden="true" size={16} />
            </Link>
          }
        />
        {categories.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton
                key={index}
                className="h-36 rounded-2xl"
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
        ) : categories.data.data.length === 0 ? (
          <EmptyState
            title="New categories are on the way"
            description="There are no active catering categories to show right now."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.data.data.slice(0, 8).map((category) => {
              const imageUrl = category.image?.url;

              return (
                <Link
                  key={category.id}
                  href={`/packages?categoryId=${encodeURIComponent(category.id)}`}
                  className="group bg-background focus-visible:ring-ring relative flex min-h-40 flex-col justify-end overflow-hidden rounded-2xl p-5 outline-none focus-visible:ring-3"
                >
                  {isSupportedImageUrl(imageUrl) ? (
                    <Image
                      src={imageUrl}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 25vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      unoptimized={isLocalUploadUrl(imageUrl)}
                    />
                  ) : (
                    <div className="bg-brand-forest-soft text-brand-forest absolute inset-0 flex items-center justify-center">
                      <Utensils aria-hidden="true" size={28} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="relative text-white">
                    <p className="font-display text-2xl">{category.name}</p>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/80">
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
    queryKey: ["featured-public-packages"],
    queryFn: ({ signal }) =>
      fetchPublicFeaturedPackages("page=1&limit=12", signal),
  });

  const featuredPackages = featured.data?.data ?? [];

  return (
    <section className="py-section">
      <PageContainer>
        <SectionHeader
          eyebrow="Selected for you"
          title="A few ways to gather beautifully."
          description="Explore packages selected by our catering partners. Every listed price is per person."
          action={
            <Link
              className="text-foreground inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
              href="/packages"
            >
              Explore all packages <ArrowRight aria-hidden="true" size={16} />
            </Link>
          }
        />
        {featured.isPending ? (
          <ResponsiveGrid columns={3}>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="space-y-4">
                <Skeleton className="aspect-[4/3] rounded-[1.4rem]" />
                <Skeleton className="h-7 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-1/2" />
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
            title="Featured packages are coming soon"
            description="There are no published featured packages available yet. Browse all available services instead."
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
          <ResponsiveGrid columns={3}>
            {featuredPackages.slice(0, 3).map((packageItem) => (
              <PackageCard key={packageItem.id} package={packageItem} />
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
