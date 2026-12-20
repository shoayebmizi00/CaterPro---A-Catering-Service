import { Router } from "express";
import { adminUsersRouter } from "../modules/admin/users.routes.js";
import { authApiRouter } from "../modules/auth/auth.routes.js";
import { bookingsRouter } from "../modules/bookings/bookings.routes.js";
import { adminBookingsRouter } from "../modules/bookings/admin-bookings.routes.js";
import { managerBookingsRouter } from "../modules/bookings/manager-bookings.routes.js";
import { managerEventsRouter } from "../modules/bookings/manager-events.routes.js";
import { categoriesRouter } from "../modules/categories/categories.routes.js";
import { analyticsRouter } from "../modules/analytics/analytics.routes.js";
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
import { managerPaymentsRouter } from "../modules/payments/manager-payments.routes.js";
import { adminPaymentsRouter } from "../modules/payments/admin-payments.routes.js";
import { profilesRouter } from "../modules/profiles/profiles.routes.js";
import { managerBusinessProfileRouter } from "../modules/profiles/business-profile.routes.js";
import { reviewsRouter } from "../modules/reviews/reviews.routes.js";
import { healthRouter } from "./health.routes.js";
import { aiRouter } from "../modules/ai/ai.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/ai", aiRouter);
apiRouter.use("/auth", authApiRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/bookings", bookingsRouter);
apiRouter.use("/admin/bookings", adminBookingsRouter);
apiRouter.use("/manager/bookings", managerBookingsRouter);
apiRouter.use("/manager/events", managerEventsRouter);
apiRouter.use("/manager/payments", managerPaymentsRouter);
apiRouter.use("/manager/business-profile", managerBusinessProfileRouter);
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/notifications", notificationsRouter);
apiRouter.use("/payments", customerPaymentsRouter);
apiRouter.use("/admin/transactions", adminPaymentsRouter);
apiRouter.use("/packages", packagesRouter);
apiRouter.use("/profiles", profilesRouter);
apiRouter.use("/reviews", reviewsRouter);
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
