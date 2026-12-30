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
    minPrice: z
      .string()
      .regex(/^\d{1,12}(?:\.\d{1,2})?$/)
      .optional(),
    maxPrice: z
      .string()
      .regex(/^\d{1,12}(?:\.\d{1,2})?$/)
      .optional(),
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

const packageImageSchema = z
  .object({
    publicId: z.string().min(1).max(200),
    sortOrder: z.coerce.number().int().min(0).max(100),
  })
  .strict();

const menuItemSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(1000).default(""),
    category: z.enum([
      "Appetizer",
      "Main Course",
      "Dessert",
      "Beverage",
      "Other",
    ]),
    imagePublicId: z.string().min(1).max(200).nullable().default(null),
    sortOrder: z.coerce.number().int().min(0).max(100).default(0),
  })
  .strict();

export const managerPackageListQuerySchema = z
  .object({
    ...paginationSchema,
    q: z.string().trim().min(1).max(100).optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
  })
  .strict();

export const adminPackageListQuerySchema = z
  .object({
    ...paginationSchema,
    q: z.string().trim().min(1).max(100).optional(),
    categoryId: objectIdSchema.optional(),
    managerId: z.string().trim().min(1).max(128).optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
  })
  .strict();

export const packageMutationSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().min(10).max(5000),
    categoryId: objectIdSchema,
    pricePerPerson: z
      .string()
      .regex(/^\d{1,9}(?:\.\d{1,2})?$/)
      .refine((value) => Number(value) > 0, "Price must be greater than zero."),
    minGuestCount: z.coerce.number().int().min(1).max(100000),
    images: z
      .array(packageImageSchema)
      .max(10)
      .refine(
        (images) =>
          new Set(images.map((image) => image.publicId)).size === images.length,
        "Each package image must be unique.",
      ),
    menuItems: z
      .array(menuItemSchema)
      .max(50)
      .refine(
        (items) =>
          items.every((item, index) =>
            items.every(
              (other, otherIndex) =>
                index === otherIndex || item.sortOrder !== other.sortOrder,
            ),
          ),
        "Menu item ordering must be unique.",
      ),
    additionalInformation: z.string().trim().max(5000).default(""),
    publicationStatus: z.enum(["draft", "published"]).default("draft"),
  })
  .strict();

export const packageUpdateSchema = packageMutationSchema.omit({
  publicationStatus: true,
});

export const adminPackageUpdateSchema = packageUpdateSchema
  .extend({
    isFeatured: z.boolean().optional(),
  })
  .strict();

export const packageStatusBodySchema = z
  .object({
    status: z.enum(["draft", "published", "archived"]),
  })
  .strict();

export const packageAssetCleanupBodySchema = z
  .object({
    publicIds: z.array(z.string().min(1).max(200)).min(1).max(20),
  })
  .strict()
  .refine(
    ({ publicIds }) => new Set(publicIds).size === publicIds.length,
    "Image identifiers must be unique.",
  );
