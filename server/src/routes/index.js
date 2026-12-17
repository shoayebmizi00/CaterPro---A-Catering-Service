import { Router } from "express";
import { adminUsersRouter } from "../modules/admin/users.routes.js";
import { authApiRouter } from "../modules/auth/auth.routes.js";
import { healthRouter } from "./health.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authApiRouter);
apiRouter.use("/admin/users", adminUsersRouter);
