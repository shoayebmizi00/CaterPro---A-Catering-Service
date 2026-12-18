import { z } from "zod";

export const aiRecommendationBodySchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(3, "Describe what you need from the catering assistant.")
      .max(2000),
    context: z
      .object({
        eventType: z.string().trim().max(80).optional(),
        guestCount: z.coerce.number().int().min(1).max(100000).optional(),
        budget: z
          .string()
          .regex(/^\d{1,12}(?:\.\d{1,2})?$/)
          .optional(),
        budgetPerPerson: z
          .string()
          .regex(/^\d{1,12}(?:\.\d{1,2})?$/)
          .optional(),
        preferences: z.array(z.string().trim().max(100)).max(20).optional(),
        menuPreferences: z.array(z.string().trim().max(100)).max(20).optional(),
      })
      .strict()
      .optional()
      .default({}),
    history: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().trim().min(1).max(1000),
          })
          .strict(),
      )
      .max(8)
      .optional()
      .default([]),
  })
  .strict();
