import { Router } from "express";
import { adminUsersRouter } from "../modules/admin/users.routes.js";
import { authApiRouter } from "../modules/auth/auth.routes.js";
import { bookingsRouter } from "../modules/bookings/bookings.routes.js";
import { managerBookingsRouter } from "../modules/bookings/manager-bookings.routes.js";
import { managerEventsRouter } from "../modules/bookings/manager-events.routes.js";
import { categoriesRouter } from "../modules/categories/categories.routes.js";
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
import { healthRouter } from "./health.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authApiRouter);
apiRouter.use("/bookings", bookingsRouter);
apiRouter.use("/manager/bookings", managerBookingsRouter);
apiRouter.use("/manager/events", managerEventsRouter);
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/packages", packagesRouter);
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
