"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { fetchBookingReview, submitBookingReview, type Review } from "./api";

const reviewSchema = z.object({
  rating: z
    .number({ error: "Choose a star rating." })
    .int()
    .min(1, "Choose a star rating.")
    .max(5, "Choose a star rating between 1 and 5."),
  comment: z
    .string()
    .trim()
    .min(10, "Share at least 10 characters about your experience.")
    .max(600, "Keep your review to 600 characters or fewer."),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;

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
          size={18}
          className={cn(index < rating ? "fill-current" : "opacity-25")}
        />
      ))}
    </div>
  );
}

export function BookingReview({ bookingId }: { bookingId: string }) {
  const queryClient = useQueryClient();
  const [hoveredRating, setHoveredRating] = useState(0);
  const reviewQuery = useQuery({
    queryKey: ["booking-review", bookingId],
    queryFn: ({ signal }) => fetchBookingReview(bookingId, signal),
    retry: false,
  });
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 0, comment: "" },
  });
  const rating = useWatch({ control: form.control, name: "rating" });
  const comment = useWatch({ control: form.control, name: "comment" });
  const reviewMutation = useMutation({
    mutationFn: submitBookingReview,
    onSuccess: async (response) => {
      queryClient.setQueryData(["booking-review", bookingId], response);
      toast.success("Your review has been shared.");
      await queryClient.invalidateQueries({
        queryKey: ["featured-reviews"],
      });
    },
    onError: (error) => toast.error(error.message),
  });

  const existingReview = reviewQuery.data?.data ?? null;

  return (
    <section
      className="border-border bg-card rounded-2xl border p-5 sm:p-6"
      aria-labelledby="booking-review-heading"
    >
      <h3 id="booking-review-heading" className="font-display text-2xl">
        Your experience
      </h3>

      {reviewQuery.isPending ? (
        <div
          className="mt-4 space-y-3"
          role="status"
          aria-label="Loading your review"
        >
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : reviewQuery.isError ? (
        <ErrorState
          className="mt-4"
          title="Your review could not be loaded"
          description={reviewQuery.error.message}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void reviewQuery.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : existingReview ? (
        <SubmittedReview review={existingReview} />
      ) : (
        <form
          className="mt-4 space-y-5"
          onSubmit={form.handleSubmit((values) =>
            reviewMutation.mutate({
              bookingId,
              rating: values.rating,
              comment: values.comment.trim(),
            }),
          )}
          noValidate
        >
          <p className="text-muted-foreground text-sm leading-6">
            Your event is complete. Share a short review to help other hosts
            choose a catering partner — it may appear on the CaterPro home page.
          </p>
          <fieldset
            aria-describedby={
              form.formState.errors.rating ? "review-rating-error" : undefined
            }
          >
            <legend className="text-sm font-medium">Your rating</legend>
            <div
              className="mt-2 flex items-center gap-1"
              onMouseLeave={() => setHoveredRating(0)}
            >
              {[1, 2, 3, 4, 5].map((value) => {
                const highlighted = value <= (hoveredRating || rating);
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value} star${value === 1 ? "" : "s"}`}
                    aria-pressed={rating === value}
                    onClick={() =>
                      form.setValue("rating", value, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    onMouseEnter={() => setHoveredRating(value)}
                    onFocus={() => setHoveredRating(value)}
                    onBlur={() => setHoveredRating(0)}
                    className="focus-visible:ring-ring inline-flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-3"
                  >
                    <Star
                      aria-hidden="true"
                      size={26}
                      className={cn(
                        "text-brand-gold transition-colors",
                        highlighted ? "fill-current" : "opacity-30",
                      )}
                    />
                  </button>
                );
              })}
              <span className="text-muted-foreground ml-2 text-sm">
                {rating ? `${rating} of 5` : "Select a rating"}
              </span>
            </div>
            {form.formState.errors.rating && (
              <p
                id="review-rating-error"
                className="text-destructive mt-1 text-xs"
                role="alert"
              >
                {form.formState.errors.rating.message}
              </p>
            )}
          </fieldset>

          <FormField
            id="review-comment"
            label="Your review"
            description="10–600 characters. Mention the menu, service, or event planning."
            error={form.formState.errors.comment?.message}
          >
            <Textarea
              id="review-comment"
              rows={4}
              maxLength={600}
              placeholder="The menu was thoughtful, the team was prepared, and our guests felt cared for…"
              aria-invalid={Boolean(form.formState.errors.comment)}
              {...form.register("comment")}
            />
          </FormField>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-muted-foreground text-xs">
              {comment.trim().length}/600 characters
            </span>
            <Button type="submit" disabled={reviewMutation.isPending}>
              {reviewMutation.isPending ? "Publishing…" : "Publish review"}
            </Button>
          </div>
          {reviewMutation.isError && (
            <p className="text-destructive text-sm" role="alert">
              {reviewMutation.error.message}
            </p>
          )}
        </form>
      )}
    </section>
  );
}

function SubmittedReview({ review }: { review: Review }) {
  return (
    <div className="mt-4">
      <RatingStars rating={review.rating} />
      <blockquote className="mt-3 text-sm leading-6">
        “{review.comment}”
      </blockquote>
      <p className="text-muted-foreground mt-3 text-xs">
        Published as {review.customerDisplayName}. Thank you for sharing your
        experience.
      </p>
    </div>
  );
}
