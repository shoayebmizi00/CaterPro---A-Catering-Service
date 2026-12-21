import { z } from "zod";

export const createStripeCheckoutSchema = z
  .object({
    bookingId: z.string().regex(/^[a-f\d]{24}$/i),
  })
  .strict();

export const verifyStripeCheckoutSchema = z
  .object({
    sessionId: z.string().regex(/^cs_[A-Za-z0-9_]+$/).max(255),
  })
  .strict();
