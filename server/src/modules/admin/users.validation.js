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
    managerApplicationStatus: z
      .enum(["none", "pending", "approved", "rejected"])
      .optional(),
  })
  .strict();

export const managerApplicationDecisionBodySchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
  })
  .strict();

export const createManagerBodySchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    password: z.string().min(12).max(128),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+() -]{7,20}$/, "Enter a valid phone number.")
      .optional(),
  })
  .strict();
