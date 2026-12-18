import { z } from "zod";

export const userIdParamsSchema = z
  .object({
    userId: z.string().trim().min(1).max(128),
  })
  .strict();

export const updateUserRoleBodySchema = z
  .object({
    role: z.enum(["customer", "manager", "admin"]),
  })
  .strict();

export const updateUserStatusBodySchema = z
  .object({
    status: z.enum(["active", "inactive"]),
  })
  .strict();

export const adminUsersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).default(""),
    role: z.enum(["customer", "manager", "admin"]).optional(),
    status: z.enum(["active", "inactive", "pending"]).optional(),
  })
  .strict();
