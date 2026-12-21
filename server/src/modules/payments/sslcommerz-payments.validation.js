import { z } from "zod";

export const sslCommerzPaymentSessionSchema = z
  .object({
    provider: z.literal("sslcommerz"),
  })
  .strict();

const optionalText = (maxLength) =>
  z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .pipe(z.string().max(maxLength))
    .optional();

export const sslCommerzCallbackSchema = z.object({
  tran_id: z
    .union([z.string(), z.number()])
    .transform((value) => String(value).trim())
    .pipe(z.string().min(1).max(100)),
  val_id: optionalText(255),
  status: optionalText(50),
  amount: optionalText(40),
  currency: optionalText(10),
  bank_tran_id: optionalText(120),
  card_type: optionalText(80),
  card_brand: optionalText(80),
  payment_type: optionalText(80),
  store_amount: optionalText(40),
});

export const verifySslCommerzPaymentSchema = z
  .object({
    tranId: z
      .string()
      .trim()
      .min(6)
      .max(100)
      .regex(/^[A-Za-z0-9_-]+$/, "Must be a valid transaction reference."),
  })
  .strict();
