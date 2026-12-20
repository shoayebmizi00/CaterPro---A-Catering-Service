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
      className="border-border bg-card/60 py-section border-y"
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
              className="border-border bg-background relative flex flex-col rounded-2xl border p-6"
            >
              <Quote
                aria-hidden="true"
                className="text-brand-gold/45 absolute top-5 right-5 size-8"
              />
              <RatingStars rating={review.rating} />
              <blockquote className="mt-4 flex-1 text-base leading-7">
                “{review.comment}”
              </blockquote>
              <figcaption className="border-border mt-5 border-t pt-4 text-sm">
                <span className="block font-medium">
                  {review.customerDisplayName}
                </span>
                <span className="text-muted-foreground mt-0.5 block text-xs">
                  {review.packageName}
                  {review.eventType ? ` · ${review.eventType}` : ""}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}
