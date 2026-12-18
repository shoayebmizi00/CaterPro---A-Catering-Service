import { z } from "zod";

export const managerPaymentsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    paymentStatus: z
      .enum([
        "Initiated",
        "PendingVerification",
        "Paid",
        "Failed",
        "Cancelled",
        "Expired",
      ])
      .optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.from || !query.to || new Date(query.from) <= new Date(query.to),
    {
      path: ["to"],
      message: "The end date must be on or after the start date.",
    },
  );
