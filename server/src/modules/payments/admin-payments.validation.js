import { z } from "zod";

const paymentStatusSchema = z.enum([
  "Initiated",
  "PendingVerification",
  "Paid",
  "Failed",
  "Cancelled",
  "Expired",
  "Refunded",
]);

export const adminPaymentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).default(""),
    paymentStatus: paymentStatusSchema.optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()
  .refine(
    ({ from, to }) => !from || !to || new Date(from) <= new Date(to),
    {
      path: ["to"],
      message: "The end date must be on or after the start date.",
    },
  );

export const adminPaymentParamsSchema = z
  .object({
    paymentId: z.string().regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId."),
  })
  .strict();

export const paymentInvestigationBodySchema = z
  .object({
    reason: z.string().trim().min(10).max(1000),
  })
  .strict();
