import { z } from "zod";

const httpsImageUrl = z
  .url()
  .refine((value) => new URL(value).protocol === "https:");

export const updateProfileBodySchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z
      .union([
        z.string().trim().regex(/^[0-9+() -]{7,20}$/),
        z.literal(""),
        z.null(),
      ])
      .optional(),
    profileImageUrl: httpsImageUrl.nullable().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "At least one profile field must be provided.",
  });
