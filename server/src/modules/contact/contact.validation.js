import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254));

export const contactSubmissionSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: emailSchema,
    subject: z.string().trim().min(3).max(120),
    message: z.string().trim().min(20).max(3000),
  })
  .strict();

export const newsletterSubscriptionSchema = z
  .object({
    email: emailSchema,
    consent: z.literal(true),
  })
  .strict();

export const adminMessageListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(["new", "reviewed", "resolved"]).optional(),
  })
  .strict();

export const adminSubscriptionListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(["active", "unsubscribed"]).optional(),
  })
  .strict();

export const messageIdParamsSchema = z
  .object({
    messageId: z.string().regex(/^[a-f\d]{24}$/i),
  })
  .strict();

export const messageStatusSchema = z
  .object({
    status: z.enum(["new", "reviewed", "resolved"]),
  })
  .strict();

export const subscriptionIdParamsSchema = z
  .object({
    subscriptionId: z.string().regex(/^[a-f\d]{24}$/i),
  })
  .strict();

export const subscriptionStatusSchema = z
  .object({
    status: z.enum(["active", "unsubscribed"]),
  })
  .strict();
