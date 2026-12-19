import { z } from "zod";
import {
  NOTIFICATION_TYPES,
  RELATED_RESOURCE_TYPES,
} from "./notification-types.js";

export const notificationsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    isRead: z.enum(["true", "false"]).optional(),
    type: z.enum(NOTIFICATION_TYPES).optional(),
    resourceType: z.enum(RELATED_RESOURCE_TYPES).optional(),
  })
  .strict();

export const notificationIdParamsSchema = z
  .object({ notificationId: z.string().regex(/^[a-f\d]{24}$/i) })
  .strict();
