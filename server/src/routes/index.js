import { Router } from "express";
import { adminUsersRouter } from "../modules/admin/users.routes.js";
import { authApiRouter } from "../modules/auth/auth.routes.js";
import { bookingsRouter } from "../modules/bookings/bookings.routes.js";
import { managerBookingsRouter } from "../modules/bookings/manager-bookings.routes.js";
import { managerEventsRouter } from "../modules/bookings/manager-events.routes.js";
import { categoriesRouter } from "../modules/categories/categories.routes.js";
import { customerAnalyticsRouter } from "../modules/analytics/analytics.routes.js";
import {
  adminContactMessagesRouter,
  adminNewsletterSubscriptionsRouter,
  contactRouter,
  newsletterRouter,
} from "../modules/contact/contact.routes.js";
import {
  adminPackagesRouter,
  managerPackagesRouter,
  packagesRouter,
} from "../modules/packages/packages.routes.js";
import { notificationsRouter } from "../modules/notifications/notifications.routes.js";
import { customerPaymentsRouter } from "../modules/payments/payments.routes.js";
import { profilesRouter } from "../modules/profiles/profiles.routes.js";
import { healthRouter } from "./health.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authApiRouter);
apiRouter.use("/analytics", customerAnalyticsRouter);
apiRouter.use("/bookings", bookingsRouter);
apiRouter.use("/manager/bookings", managerBookingsRouter);
apiRouter.use("/manager/events", managerEventsRouter);
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/notifications", notificationsRouter);
apiRouter.use("/payments", customerPaymentsRouter);
apiRouter.use("/packages", packagesRouter);
apiRouter.use("/profiles", profilesRouter);
apiRouter.use("/manager/packages", managerPackagesRouter);
apiRouter.use("/admin/packages", adminPackagesRouter);
apiRouter.use("/contact", contactRouter);
apiRouter.use("/newsletter", newsletterRouter);
apiRouter.use("/admin/users", adminUsersRouter);
apiRouter.use("/admin/contact-messages", adminContactMessagesRouter);
apiRouter.use(
  "/admin/newsletter-subscriptions",
  adminNewsletterSubscriptionsRouter,
);
