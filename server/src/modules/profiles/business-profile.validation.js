import { z } from "zod";

const contactNumberSchema = z
  .union([
    z.string().trim().regex(/^[0-9+() -]{7,20}$/),
    z.literal(""),
    z.null(),
  ])
  .transform((value) => (value ? value.trim() : null));

export const managerBusinessProfileBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(2000),
    contactNumber: contactNumberSchema,
    address: z
      .object({
        addressLine: z.string().trim().max(240),
        city: z.string().trim().max(100),
        postalCode: z.string().trim().max(20),
        country: z.string().trim().max(100),
      })
      .strict(),
  })
  .strict();
