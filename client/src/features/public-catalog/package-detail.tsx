"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Leaf, Utensils } from "lucide-react";
import { PageContainer, SectionHeader } from "@/components/layout/containers";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerBookingCta } from "@/features/bookings/customer-booking-cta";
import { ApiRequestError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { isLocalUploadUrl } from "@/lib/image-url";
import { fetchPublicPackage, formatPrice, isSupportedImageUrl } from "./api";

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
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const isValidPackageId = /^[a-f\d]{24}$/i.test(packageId);
  const packageQuery = useQuery({
    queryKey: ["public-package", packageId],
    queryFn: ({ signal }) => fetchPublicPackage(packageId, signal),
    enabled: isValidPackageId,
    retry: (failureCount, error) =>
      !(error instanceof ApiRequestError && error.status < 500) &&
      failureCount < 1,
  });

  if (!isValidPackageId) {
    return (
      <main id="main-content" className="py-section flex-1">
        <PageContainer className="max-w-reading">
          <ErrorState
            title="Invalid package link"
            description="The package ID in this link is not valid."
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

  if (packageQuery.isPending) {
    return (
      <main id="main-content" className="flex-1">
        <PackageDetailSkeleton />
      </main>
    );
  }

  if (packageQuery.isError) {
    const notFound =
      packageQuery.error instanceof ApiRequestError &&
      packageQuery.error.status === 404;

    return (
      <main id="main-content" className="py-section flex-1">
        <PageContainer className="max-w-reading">
          <ErrorState
            title={
              notFound ? "Package not found" : "Package details unavailable"
            }
            description={
              notFound
                ? "This package is not published or its category or catering manager is inactive."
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
  const selectedImage =
    packageItem.images[selectedImageIndex] ?? packageItem.images[0];
  const contactSubject = encodeURIComponent(
    `Question about ${packageItem.name}`,
  );

  return (
    <main id="main-content" className="flex-1">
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
            <div className="space-y-3">
              <div className="bg-brand-forest-soft relative aspect-[4/3] overflow-hidden rounded-[1.5rem]">
                {isSupportedImageUrl(selectedImage?.url) ? (
                  <Image
                    src={selectedImage.url}
                    alt={`${packageItem.name} catering`}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    className="object-cover"
                    unoptimized={isLocalUploadUrl(selectedImage.url)}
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
              {packageItem.images.length > 1 && (
                <div
                  role="group"
                  className="flex gap-3 overflow-x-auto pb-1"
                  aria-label="Package image gallery"
                >
                  {packageItem.images.map((image, index) => (
                    <button
                      key={`${image.url}-${index}`}
                      type="button"
                      aria-label={`View image ${index + 1} of ${packageItem.name}`}
                      aria-pressed={selectedImageIndex === index}
                      onClick={() => setSelectedImageIndex(index)}
                      className={cn(
                        "focus-visible:ring-ring relative size-20 shrink-0 overflow-hidden rounded-xl outline-none focus-visible:ring-3 sm:size-24",
                        selectedImageIndex === index &&
                          "ring-brand-forest ring-2 ring-offset-2",
                      )}
                    >
                      {isSupportedImageUrl(image.url) ? (
                        <Image
                          src={image.url}
                          alt=""
                          fill
                          sizes="96px"
                          className="object-cover"
                          unoptimized={isLocalUploadUrl(image.url)}
                        />
                      ) : (
                        <span className="bg-brand-forest-soft text-brand-forest flex size-full items-center justify-center">
                          <Utensils aria-hidden="true" size={22} />
                        </span>
                      )}
                    </button>
                  ))}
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
                <div className="border-border mt-5 rounded-xl border p-4">
                  <p className="text-muted-foreground text-xs">
                    Catering partner
                  </p>
                  <p className="text-foreground mt-1 font-medium">
                    {packageItem.manager.businessProfile?.name ??
                      packageItem.manager.name}
                  </p>
                  {packageItem.manager.businessProfile?.description && (
                    <p className="text-muted-foreground mt-2 text-sm leading-6">
                      {packageItem.manager.businessProfile.description}
                    </p>
                  )}
                  {packageItem.manager.businessProfile?.name && (
                    <p className="text-muted-foreground mt-2 text-xs">
                      Managed by {packageItem.manager.name}
                    </p>
                  )}
                </div>
              )}
              <div className="mt-7 flex flex-wrap gap-3">
                <CustomerBookingCta packageId={packageItem.id} />
                <Link
                  href={`/contact?subject=${contactSubject}`}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                  )}
                >
                  Ask about this package
                </Link>
                <p className="text-muted-foreground flex min-h-12 items-center text-xs">
                  An enquiry does not submit a booking request.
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
                  className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    {menuItem.image && (
                      <div className="bg-brand-forest-soft relative size-20 shrink-0 overflow-hidden rounded-xl sm:size-24">
                        {isSupportedImageUrl(menuItem.image.url) ? (
                          <Image
                            src={menuItem.image.url}
                            alt={`${menuItem.name} dish`}
                            fill
                            sizes="96px"
                            className="object-cover"
                            unoptimized={isLocalUploadUrl(menuItem.image.url)}
                          />
                        ) : (
                          <div
                            role="img"
                            aria-label={`${menuItem.name} dish image unavailable`}
                            className="text-brand-forest flex size-full items-center justify-center"
                          >
                            <Utensils aria-hidden="true" size={22} />
                          </div>
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="font-medium">{menuItem.name}</h2>
                      {menuItem.description && (
                        <p className="text-muted-foreground mt-1 text-sm leading-6">
                          {menuItem.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-muted-foreground flex shrink-0 items-center gap-3 text-xs">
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
