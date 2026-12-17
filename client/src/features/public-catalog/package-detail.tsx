"use client";

import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Leaf, Utensils } from "lucide-react";
import { PageContainer, SectionHeader } from "@/components/layout/containers";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchPublicPackage, formatPrice, isCloudinaryImage } from "./api";

function PackageDetailSkeleton() {
  return (
    <PageContainer className="py-section grid gap-8 lg:grid-cols-2">
      <Skeleton className="aspect-[4/3] rounded-[1.5rem]" />
      <div className="space-y-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-12 w-3/4" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-11 w-52" />
      </div>
    </PageContainer>
  );
}

export function PackageDetail({ packageId }: { packageId: string }) {
  const packageQuery = useQuery({
    queryKey: ["public-package", packageId],
    queryFn: ({ signal }) => fetchPublicPackage(packageId, signal),
  });

  if (packageQuery.isPending) {
    return (
      <main className="flex-1">
        <PackageDetailSkeleton />
      </main>
    );
  }

  if (packageQuery.isError) {
    const notFound =
      packageQuery.error instanceof Error &&
      "status" in packageQuery.error &&
      packageQuery.error.status === 404;

    return (
      <main className="py-section flex-1">
        <PageContainer className="max-w-reading">
          <ErrorState
            title={
              notFound ? "Package not found" : "Package details unavailable"
            }
            description={
              notFound
                ? "This package is not currently published or the link is no longer available."
                : packageQuery.error.message
            }
            action={
              <Link
                href="/packages"
                className={buttonVariants({ variant: "outline" })}
              >
                <ArrowLeft aria-hidden="true" />
                Browse catering services
              </Link>
            }
          />
        </PageContainer>
      </main>
    );
  }

  const packageItem = packageQuery.data.data;
  const image = packageItem.images[0]?.url;
  const contactSubject = encodeURIComponent(
    `Question about ${packageItem.name}`,
  );

  return (
    <main className="flex-1">
      <section className="py-8 sm:py-12">
        <PageContainer>
          <Link
            className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 text-sm"
            href="/packages"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            All catering services
          </Link>
          <div className="mt-5 grid items-start gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
            <div className="bg-brand-forest-soft relative aspect-[4/3] overflow-hidden rounded-[1.5rem]">
              {isCloudinaryImage(image) ? (
                <Image
                  src={image}
                  alt={`${packageItem.name} catering table`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="object-cover"
                />
              ) : (
                <div
                  role="img"
                  aria-label={`${packageItem.name} catering image unavailable`}
                  className="text-brand-forest flex size-full items-center justify-center"
                >
                  <Utensils aria-hidden="true" size={40} />
                </div>
              )}
            </div>
            <div className="py-2">
              {packageItem.category && (
                <p className="text-brand-forest text-xs font-semibold tracking-[0.18em] uppercase">
                  {packageItem.category.name}
                </p>
              )}
              <h1 className="font-display mt-3 text-4xl leading-tight tracking-tight sm:text-5xl">
                {packageItem.name}
              </h1>
              <p className="text-muted-foreground mt-4 text-base leading-7">
                {packageItem.description}
              </p>
              <div className="border-border mt-7 grid grid-cols-2 gap-4 border-y py-5">
                <div>
                  <p className="text-muted-foreground text-xs">
                    Price per person
                  </p>
                  <p className="mt-1 text-xl font-medium">
                    {formatPrice(
                      packageItem.pricePerPerson,
                      packageItem.currency,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">
                    Minimum guests
                  </p>
                  <p className="mt-1 text-xl font-medium">
                    {packageItem.minGuestCount}
                  </p>
                </div>
              </div>
              {packageItem.maxGuestCount && (
                <p className="text-muted-foreground mt-3 text-sm">
                  Up to {packageItem.maxGuestCount} guests
                </p>
              )}
              {packageItem.manager && (
                <div className="text-muted-foreground mt-5 text-sm">
                  Catering partner:{" "}
                  <span className="text-foreground font-medium">
                    {packageItem.manager.name}
                  </span>
                </div>
              )}
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href={`/contact?subject=${contactSubject}`}
                  className={cn(buttonVariants({ size: "lg" }))}
                >
                  Ask about this package
                </Link>
                <p className="text-muted-foreground flex min-h-12 items-center text-xs">
                  No booking is created by sending an enquiry.
                </p>
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      <section className="border-border bg-card/60 py-section border-y">
        <PageContainer>
          <SectionHeader
            eyebrow="Included menu"
            title="A closer look at the table."
            description="Menu details are shown as published by the catering partner."
          />
          {packageItem.menuItems.length === 0 ? (
            <EmptyState
              title="Menu details aren’t available"
              description="Contact CaterPro if you’d like to ask about what’s included."
              action={
                <Link
                  href={`/contact?subject=${contactSubject}`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Ask a question
                </Link>
              }
            />
          ) : (
            <ul className="divide-border border-border divide-y border-y">
              {packageItem.menuItems.map((menuItem, index) => (
                <li
                  key={`${menuItem.name}-${index}`}
                  className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <h2 className="font-medium">{menuItem.name}</h2>
                    {menuItem.description && (
                      <p className="text-muted-foreground mt-1 text-sm leading-6">
                        {menuItem.description}
                      </p>
                    )}
                  </div>
                  <div className="text-muted-foreground flex items-center gap-3 text-xs">
                    {menuItem.category && <span>{menuItem.category}</span>}
                    {menuItem.isVegetarian && (
                      <span className="text-primary inline-flex items-center gap-1">
                        <Leaf aria-hidden="true" size={14} />
                        Vegetarian
                      </span>
                    )}
                    <span>{menuItem.isIncluded ? "Included" : "Optional"}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </PageContainer>
      </section>
    </main>
  );
}
