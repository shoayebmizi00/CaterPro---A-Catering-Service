import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  approveManager,
  createManagerAccountController,
  getAdminUserController,
  listAdminUsersController,
  reviewManagerApplicationController,
  updateUserRole,
  updateUserStatusController,
} from "./users.controller.js";
import {
  adminUsersQuerySchema,
  createManagerBodySchema,
  managerApplicationDecisionBodySchema,
  updateUserRoleBodySchema,
  updateUserStatusBodySchema,
  userIdParamsSchema,
} from "./users.validation.js";

export const adminUsersRouter = Router();

adminUsersRouter.use(requireAuth, requireRole("admin"));
adminUsersRouter.post(
  "/",
  validateRequest({ body: createManagerBodySchema }),
  createManagerAccountController,
);
adminUsersRouter.get(
  "/",
  validateRequest({ query: adminUsersQuerySchema }),
  listAdminUsersController,
);
adminUsersRouter.get(
  "/:userId",
  validateRequest({ params: userIdParamsSchema }),
  getAdminUserController,
);
adminUsersRouter.patch(
  "/:userId/role",
  validateRequest({
    params: userIdParamsSchema,
    body: updateUserRoleBodySchema,
  }),
  updateUserRole,
);
adminUsersRouter.patch(
  "/:userId/status",
  validateRequest({
    params: userIdParamsSchema,
    body: updateUserStatusBodySchema,
  }),
  updateUserStatusController,
);
adminUsersRouter.post(
  "/:userId/manager-approval",
  validateRequest({ params: userIdParamsSchema }),
  approveManager,
);
adminUsersRouter.patch(
  "/:userId/manager-application",
  validateRequest({
    params: userIdParamsSchema,
    body: managerApplicationDecisionBodySchema,
  }),
  reviewManagerApplicationController,
);
