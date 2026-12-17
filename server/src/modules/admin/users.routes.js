import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import { updateUserRole } from "./users.controller.js";
import {
  updateUserRoleBodySchema,
  userIdParamsSchema,
} from "./users.validation.js";

export const adminUsersRouter = Router();

adminUsersRouter.patch(
  "/:userId/role",
  requireAuth,
  requireRole("admin"),
  validateRequest({
    params: userIdParamsSchema,
    body: updateUserRoleBodySchema,
  }),
  updateUserRole,
);
