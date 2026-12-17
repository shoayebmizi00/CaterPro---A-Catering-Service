import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  createCategoryRecord,
  deleteCategoryRecord,
  getCategoryById,
  listCategories,
  updateCategoryRecord,
} from "./categories.controller.js";
import {
  categoryByIdQuerySchema,
  categoryIdParamsSchema,
  categoryListQuerySchema,
  createCategoryBodySchema,
  updateCategoryBodySchema,
} from "./categories.validation.js";

export const categoriesRouter = Router();

function requireAdminForInactiveCategories(request, response, next) {
  if (request.query.activeOnly !== "false") {
    next();
    return;
  }

  requireAuth(request, response, (error) => {
    if (error) {
      next(error);
      return;
    }
    requireRole("admin")(request, response, next);
  });
}

function requireAdminForInactiveCategory(request, response, next) {
  if (request.query.includeInactive !== "true") {
    next();
    return;
  }

  requireAuth(request, response, (error) => {
    if (error) {
      next(error);
      return;
    }
    requireRole("admin")(request, response, next);
  });
}

const requireCategoryAdmin = [requireAuth, requireRole("admin")];

categoriesRouter.get(
  "/",
  requireAdminForInactiveCategories,
  validateRequest({ query: categoryListQuerySchema }),
  listCategories,
);
categoriesRouter.post(
  "/",
  ...requireCategoryAdmin,
  validateRequest({ body: createCategoryBodySchema }),
  createCategoryRecord,
);
categoriesRouter.get(
  "/:categoryId",
  requireAdminForInactiveCategory,
  validateRequest({
    params: categoryIdParamsSchema,
    query: categoryByIdQuerySchema,
  }),
  getCategoryById,
);
categoriesRouter.patch(
  "/:categoryId",
  ...requireCategoryAdmin,
  validateRequest({
    params: categoryIdParamsSchema,
    body: updateCategoryBodySchema,
  }),
  updateCategoryRecord,
);
categoriesRouter.delete(
  "/:categoryId",
  ...requireCategoryAdmin,
  validateRequest({ params: categoryIdParamsSchema }),
  deleteCategoryRecord,
);
