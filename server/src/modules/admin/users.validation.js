import { z } from "zod";

export const userIdParamsSchema = z
  .object({
    userId: z.string().trim().min(1).max(128),
  })
  .strict();

export const updateUserRoleBodySchema = z
  .object({
    role: z.enum(["customer", "manager"]),
  })
  .strict();
