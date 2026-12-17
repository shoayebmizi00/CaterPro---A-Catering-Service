import { z } from "zod";

export const objectIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^[a-f\d]{24}$/i, "Must be a 24-character hexadecimal ObjectId."),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const dateRangeQuerySchema = z
  .object({
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
  })
  .refine(
    ({ from, to }) =>
      !from || !to || new Date(from).getTime() <= new Date(to).getTime(),
    {
      path: ["to"],
      message: "The end date must be on or after the start date.",
    },
  );
