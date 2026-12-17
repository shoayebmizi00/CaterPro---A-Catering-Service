import { z } from "zod";

const notificationTypes = [
  "BOOKING_ACCEPTED",
  "BOOKING_REJECTED",
  "EVENT_PREPARATION",
  "EVENT_IN_PROGRESS",
  "EVENT_COMPLETED",
];

export const notificationsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    isRead: z.enum(["true", "false"]).optional(),
    type: z.enum(notificationTypes).optional(),
  })
  .strict();

export const notificationIdParamsSchema = z
  .object({ notificationId: z.string().regex(/^[a-f\d]{24}$/i) })
  .strict();
