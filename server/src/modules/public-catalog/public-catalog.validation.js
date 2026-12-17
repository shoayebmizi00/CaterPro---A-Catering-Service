import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

const paginationSchema = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const categoryListQuerySchema = z
  .object({
    ...paginationSchema,
    activeOnly: z.enum(["true", "false"]).default("true"),
    sort: z.enum(["name", "createdAt"]).default("name"),
  })
  .strict();

export const packageListQuerySchema = z
  .object({
    ...paginationSchema,
    q: z.string().trim().min(1).max(100).optional(),
    categoryId: objectIdSchema.optional(),
    minPrice: z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/).optional(),
    maxPrice: z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/).optional(),
    sort: z
      .enum(["price_asc", "price_desc", "newest", "featured"])
      .default("newest"),
  })
  .strict()
  .refine(
    ({ minPrice, maxPrice }) =>
      minPrice === undefined ||
      maxPrice === undefined ||
      Number(minPrice) <= Number(maxPrice),
    {
      path: ["maxPrice"],
      message: "Maximum price must be greater than or equal to minimum price.",
    },
  );

export const packageIdParamsSchema = z
  .object({ packageId: objectIdSchema })
  .strict();
