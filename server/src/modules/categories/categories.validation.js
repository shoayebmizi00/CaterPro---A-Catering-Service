import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const categoryImageHosts = new Set([
  "res.cloudinary.com",
  "i.ibb.co",
  "i.ibb.co.com",
]);

const imageSchema = z
  .object({
    url: z
      .string()
      .url()
      .refine((value) => {
        const url = new URL(value);
        return (
          url.protocol === "https:" &&
          categoryImageHosts.has(url.hostname.toLowerCase())
        );
      }, "Category images must use HTTPS Cloudinary or ImgBB URLs."),
    publicId: z.string().trim().min(1).max(255),
  })
  .strict();

export const categoryIdParamsSchema = z
  .object({ categoryId: objectIdSchema })
  .strict();

export const categoryByIdQuerySchema = z
  .object({
    includeInactive: z.enum(["true", "false"]).default("false"),
  })
  .strict();

export const categoryListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    activeOnly: z.enum(["true", "false"]).default("true"),
    sort: z.enum(["name", "createdAt"]).default("name"),
  })
  .strict();

export const createCategoryBodySchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    slug: slugSchema,
    description: z.string().trim().max(1000).optional().default(""),
    image: imageSchema.nullable().optional(),
    icon: z.string().trim().max(50).nullable().optional(),
  })
  .strict();

export const updateCategoryBodySchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    slug: slugSchema.optional(),
    description: z.string().trim().max(1000).optional(),
    image: imageSchema.nullable().optional(),
    icon: z.string().trim().max(50).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "At least one category field must be provided.",
  });
