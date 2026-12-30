import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  archiveManagerPackageController,
  changeManagerPackageStatusController,
  createManagerPackageController,
  editAdminPackageController,
  editManagerPackageController,
  getManagerPackageController,
  getPackage,
  listFeaturedPackages,
  listAdminPackagesController,
  getAdminPackageController,
  listManagerPackagesController,
  moderatePackageStatusController,
  listPackages,
  removeUnusedAdminPackageImagesController,
  removeUnusedManagerPackageImagesController,
  uploadAdminPackageImageController,
  uploadManagerPackageImageController,
} from "./packages.controller.js";
import {
  adminPackageUpdateSchema,
  managerPackageListQuerySchema,
  adminPackageListQuerySchema,
  packageAssetCleanupBodySchema,
  packageIdParamsSchema,
  packageListQuerySchema,
  packageMutationSchema,
  packageUpdateSchema,
  packageStatusBodySchema,
} from "./packages.validation.js";
import { receivePackageImage } from "./package-upload.middleware.js";

export const packagesRouter = Router();

packagesRouter.get(
  "/",
  validateRequest({ query: packageListQuerySchema }),
  listPackages,
);
packagesRouter.get(
  "/featured",
  validateRequest({ query: packageListQuerySchema }),
  listFeaturedPackages,
);
packagesRouter.get(
  "/:packageId",
  validateRequest({ params: packageIdParamsSchema }),
  getPackage,
);

export const managerPackagesRouter = Router();

managerPackagesRouter.use(requireAuth, requireRole("manager"));
managerPackagesRouter.get(
  "/",
  validateRequest({ query: managerPackageListQuerySchema }),
  listManagerPackagesController,
);
managerPackagesRouter.post(
  "/uploads",
  receivePackageImage,
  uploadManagerPackageImageController,
);
managerPackagesRouter.delete(
  "/uploads",
  validateRequest({ body: packageAssetCleanupBodySchema }),
  removeUnusedManagerPackageImagesController,
);
managerPackagesRouter.post(
  "/",
  validateRequest({ body: packageMutationSchema }),
  createManagerPackageController,
);
managerPackagesRouter.get(
  "/:packageId",
  validateRequest({ params: packageIdParamsSchema }),
  getManagerPackageController,
);
managerPackagesRouter.patch(
  "/:packageId",
  validateRequest({
    params: packageIdParamsSchema,
    body: packageUpdateSchema,
  }),
  editManagerPackageController,
);
managerPackagesRouter.patch(
  "/:packageId/status",
  validateRequest({
    params: packageIdParamsSchema,
    body: packageStatusBodySchema,
  }),
  changeManagerPackageStatusController,
);
managerPackagesRouter.delete(
  "/:packageId",
  validateRequest({ params: packageIdParamsSchema }),
  archiveManagerPackageController,
);

export const adminPackagesRouter = Router();
adminPackagesRouter.use(requireAuth, requireRole("admin"));
adminPackagesRouter.get(
  "/",
  validateRequest({ query: adminPackageListQuerySchema }),
  listAdminPackagesController,
);
adminPackagesRouter.get(
  "/:packageId",
  validateRequest({ params: packageIdParamsSchema }),
  getAdminPackageController,
);
adminPackagesRouter.patch(
  "/:packageId/status",
  validateRequest({
    params: packageIdParamsSchema,
    body: packageStatusBodySchema,
  }),
  moderatePackageStatusController,
);
adminPackagesRouter.patch(
  "/:packageId",
  validateRequest({
    params: packageIdParamsSchema,
    body: adminPackageUpdateSchema,
  }),
  editAdminPackageController,
);
adminPackagesRouter.post(
  "/:packageId/uploads",
  validateRequest({ params: packageIdParamsSchema }),
  receivePackageImage,
  uploadAdminPackageImageController,
);
adminPackagesRouter.delete(
  "/:packageId/uploads",
  validateRequest({
    params: packageIdParamsSchema,
    body: packageAssetCleanupBodySchema,
  }),
  removeUnusedAdminPackageImagesController,
);
