import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import { receiveProfileImage } from "./profile-upload.middleware.js";
import {
  editOwnBusinessProfileController,
  getOwnBusinessProfileController,
  uploadOwnBusinessImageController,
} from "./business-profile.controller.js";
import { managerBusinessProfileBodySchema } from "./business-profile.validation.js";

export const managerBusinessProfileRouter = Router();

managerBusinessProfileRouter.use(requireAuth, requireRole("manager"));
managerBusinessProfileRouter.get("/", getOwnBusinessProfileController);
managerBusinessProfileRouter.patch(
  "/",
  validateRequest({ body: managerBusinessProfileBodySchema }),
  editOwnBusinessProfileController,
);
managerBusinessProfileRouter.post(
  "/image",
  receiveProfileImage,
  uploadOwnBusinessImageController,
);
