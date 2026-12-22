"use client";

import { useQuery } from "@tanstack/react-query";
import { Quote, Star } from "lucide-react";
import { PageContainer, SectionHeader } from "@/components/layout/containers";
import { cn } from "@/lib/utils";
import { fetchFeaturedReviews } from "./api";

function RatingStars({ rating }: { rating: number }) {
  return (
    <div
      className="text-brand-gold flex gap-1"
      role="img"
      aria-label={`Rated ${rating} out of 5`}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          aria-hidden="true"
          size={16}
          className={cn(index < rating ? "fill-current" : "opacity-25")}
        />
      ))}
    </div>
  );
}

function reviewerInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "C";
}

export function CustomerTestimonials() {
  const reviewsQuery = useQuery({
    queryKey: ["featured-reviews"],
    queryFn: ({ signal }) => fetchFeaturedReviews(signal),
  });
  const reviews = reviewsQuery.data ?? [];

  if (reviewsQuery.isPending || reviewsQuery.isError || reviews.length === 0) {
    return null;
  }

  return (
    <section
      className="py-section"
      aria-labelledby="customer-testimonials-heading"
    >
      <PageContainer>
        <div id="customer-testimonials-heading">
          <SectionHeader
            eyebrow="From our customers"
            title="Kind words from real gatherings."
            description="Reviews shared by customers after their completed CaterPro events."
          />
        </div>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {reviews.map((review) => (
            <figure
              key={review.id}
              className="group border-border/80 bg-card/85 rounded-card hover:border-brand-gold/45 hover:shadow-lifted shadow-soft relative flex flex-col border p-6 transition-[border-color,box-shadow] duration-300 sm:p-7"
            >
              <div className="flex items-center justify-between gap-4">
                <RatingStars rating={review.rating} />
                <span className="bg-brand-gold/12 text-brand-gold flex size-10 items-center justify-center rounded-full">
                  <Quote aria-hidden="true" className="size-5" />
                </span>
              </div>
              <blockquote className="font-display mt-5 flex-1 text-xl leading-[1.5] tracking-tight">
                “{review.comment}”
              </blockquote>
              <figcaption className="border-border/80 mt-6 flex items-center gap-3 border-t pt-5">
                <span
                  aria-hidden="true"
                  className="bg-brand-forest-soft text-brand-forest flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                >
                  {reviewerInitial(review.customerDisplayName)}
                </span>
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">
                    {review.customerDisplayName}
                  </span>
                  <span className="text-muted-foreground mt-0.5 block truncate text-xs">
                    {review.packageName}
                    {review.eventType ? ` · ${review.eventType}` : ""}
                  </span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}
