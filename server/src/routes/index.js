import { Router } from "express";
import { adminUsersRouter } from "../modules/admin/users.routes.js";
import { authApiRouter } from "../modules/auth/auth.routes.js";
import {
  adminContactMessagesRouter,
  adminNewsletterSubscriptionsRouter,
  contactRouter,
  newsletterRouter,
} from "../modules/contact/contact.routes.js";
import {
  categoriesRouter,
  packagesRouter,
} from "../modules/public-catalog/public-catalog.routes.js";
import { healthRouter } from "./health.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authApiRouter);
apiRouter.use("/categories", categoriesRouter);
apiRouter.use("/packages", packagesRouter);
apiRouter.use("/contact", contactRouter);
apiRouter.use("/newsletter", newsletterRouter);
apiRouter.use("/admin/users", adminUsersRouter);
apiRouter.use("/admin/contact-messages", adminContactMessagesRouter);
apiRouter.use(
  "/admin/newsletter-subscriptions",
  adminNewsletterSubscriptionsRouter,
);
