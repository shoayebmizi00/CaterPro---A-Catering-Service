import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import { listManagerEventsController } from "./manager-bookings.controller.js";
import { managerEventsQuerySchema } from "./bookings.validation.js";

export const managerEventsRouter = Router();

managerEventsRouter.use(requireAuth, requireRole("manager"));
managerEventsRouter.get(
  "/",
  validateRequest({ query: managerEventsQuerySchema }),
  listManagerEventsController,
);
