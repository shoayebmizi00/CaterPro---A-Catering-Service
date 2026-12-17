import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  getPackage,
  listCategories,
  listPackages,
} from "./public-catalog.controller.js";
import {
  categoryListQuerySchema,
  packageIdParamsSchema,
  packageListQuerySchema,
} from "./public-catalog.validation.js";

export const categoriesRouter = Router();
export const packagesRouter = Router();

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

categoriesRouter.get(
  "/",
  requireAdminForInactiveCategories,
  validateRequest({ query: categoryListQuerySchema }),
  listCategories,
);

packagesRouter.get(
  "/",
  validateRequest({ query: packageListQuerySchema }),
  listPackages,
);
packagesRouter.get(
  "/:packageId",
  validateRequest({ params: packageIdParamsSchema }),
  getPackage,
);
