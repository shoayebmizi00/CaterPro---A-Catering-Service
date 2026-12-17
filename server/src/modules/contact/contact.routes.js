import { Router } from "express";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { publicFormRateLimit } from "../../middlewares/rate-limit.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import {
  createContactMessage,
  createNewsletterSubscription,
  listAdminContactMessages,
  listAdminNewsletterSubscriptions,
  updateAdminContactMessage,
  updateAdminNewsletterSubscription,
} from "./contact.controller.js";
import {
  adminMessageListQuerySchema,
  adminSubscriptionListQuerySchema,
  contactSubmissionSchema,
  messageIdParamsSchema,
  messageStatusSchema,
  newsletterSubscriptionSchema,
  subscriptionIdParamsSchema,
  subscriptionStatusSchema,
} from "./contact.validation.js";

export const contactRouter = Router();
export const newsletterRouter = Router();
export const adminContactMessagesRouter = Router();
export const adminNewsletterSubscriptionsRouter = Router();

contactRouter.post(
  "/",
  publicFormRateLimit,
  validateRequest({ body: contactSubmissionSchema }),
  createContactMessage,
);

newsletterRouter.post(
  "/",
  publicFormRateLimit,
  validateRequest({ body: newsletterSubscriptionSchema }),
  createNewsletterSubscription,
);

adminContactMessagesRouter.get(
  "/",
  requireAuth,
  requireRole("admin"),
  validateRequest({ query: adminMessageListQuerySchema }),
  listAdminContactMessages,
);
adminContactMessagesRouter.patch(
  "/:messageId/status",
  requireAuth,
  requireRole("admin"),
  validateRequest({
    params: messageIdParamsSchema,
    body: messageStatusSchema,
  }),
  updateAdminContactMessage,
);

adminNewsletterSubscriptionsRouter.get(
  "/",
  requireAuth,
  requireRole("admin"),
  validateRequest({ query: adminSubscriptionListQuerySchema }),
  listAdminNewsletterSubscriptions,
);
adminNewsletterSubscriptionsRouter.patch(
  "/:subscriptionId/status",
  requireAuth,
  requireRole("admin"),
  validateRequest({
    params: subscriptionIdParamsSchema,
    body: subscriptionStatusSchema,
  }),
  updateAdminNewsletterSubscription,
);
