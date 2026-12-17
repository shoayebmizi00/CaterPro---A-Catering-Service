import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  editOwnProfileController,
  getOwnProfileController,
  uploadOwnProfileImageController,
} from "./profiles.controller.js";
import { receiveProfileImage } from "./profile-upload.middleware.js";
import { updateProfileBodySchema } from "./profiles.validation.js";

export const profilesRouter = Router();

profilesRouter.use(requireAuth);
profilesRouter.get("/me", getOwnProfileController);
profilesRouter.patch(
  "/me",
  validateRequest({ body: updateProfileBodySchema }),
  editOwnProfileController,
);
profilesRouter.post(
  "/me/image",
  receiveProfileImage,
  uploadOwnProfileImageController,
);
