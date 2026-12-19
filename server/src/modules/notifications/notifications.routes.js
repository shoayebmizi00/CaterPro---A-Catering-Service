import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  deleteNotificationController,
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
  unreadNotificationCountController,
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
notificationsRouter.get(
  "/unread-count",
  unreadNotificationCountController,
);
notificationsRouter.patch(
  "/read-all",
  markAllNotificationsReadController,
);
notificationsRouter.patch(
  "/:notificationId/read",
  validateRequest({ params: notificationIdParamsSchema }),
  markNotificationReadController,
);
notificationsRouter.delete(
  "/:notificationId",
  validateRequest({ params: notificationIdParamsSchema }),
  deleteNotificationController,
);
