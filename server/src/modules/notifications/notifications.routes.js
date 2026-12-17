import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
} from "./notifications.controller.js";
import {
  notificationIdParamsSchema,
  notificationsQuerySchema,
} from "./notifications.validation.js";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);
notificationsRouter.get(
  "/",
  validateRequest({ query: notificationsQuerySchema }),
  listNotificationsController,
);
notificationsRouter.patch(
  "/:notificationId/read",
  validateRequest({ params: notificationIdParamsSchema }),
  markNotificationReadController,
);
notificationsRouter.post("/read-all", markAllNotificationsReadController);
