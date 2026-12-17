import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { getCurrentUser } from "./auth.controller.js";

export const authApiRouter = Router();

authApiRouter.get("/me", requireAuth, getCurrentUser);
