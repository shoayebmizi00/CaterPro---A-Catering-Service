import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

export const featuredReviewsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(12).default(6),
  })
  .strict();

export const reviewBookingParamsSchema = z
  .object({
    bookingId: objectIdSchema,
  })
  .strict();

export const createReviewBodySchema = z
  .object({
    bookingId: objectIdSchema,
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(10).max(600),
  })
  .strict();
