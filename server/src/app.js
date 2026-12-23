import express from "express";
import { localPackageImageDirectory } from "./services/local-image-storage.js";
import { handleAuthRequest } from "./auth/auth-handler.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFoundHandler } from "./middlewares/not-found.js";
import { apiRateLimit, authRateLimit } from "./middlewares/rate-limit.js";
import { requestIdMiddleware } from "./middlewares/request-id.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { corsPolicy, securityHeaders } from "./middlewares/security.js";
import { stripeWebhookController } from "./modules/payments/stripe-payments.controller.js";
import { apiRouter } from "./routes/index.js";

export const app = express();

app.disable("x-powered-by");
// Hosted platforms (Render, Railway, Vercel) terminate TLS at one reverse
// proxy and set X-Forwarded-For. Trust that single hop in production so rate
// limits identify clients safely.
if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}
app.use(requestIdMiddleware);
app.use(requestLogger());
app.use(securityHeaders);
app.use(corsPolicy);
if (env.NODE_ENV !== "production") {
  app.use(
    "/uploads",
    express.static(localPackageImageDirectory, {
      dotfiles: "deny",
      index: false,
      setHeaders(response) {
        response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        response.setHeader(
          "Cache-Control",
          "public, max-age=31536000, immutable",
        );
      },
    }),
  );
}
app.use(
  [
    "/api/auth/sign-in/email",
    "/api/auth/sign-in/social",
    "/api/auth/sign-up/email",
  ],
  authRateLimit,
);
app.all("/api/auth/*splat", apiRateLimit, handleAuthRequest);
app.post(
  "/api/v1/payments/stripe/webhook",
  apiRateLimit,
  express.raw({
    type: "application/json",
    limit: env.REQUEST_BODY_LIMIT_BYTES,
  }),
  stripeWebhookController,
);
app.use(express.json({ limit: env.REQUEST_BODY_LIMIT_BYTES }));
app.use(
  express.urlencoded({
    extended: false,
    limit: env.REQUEST_BODY_LIMIT_BYTES,
  }),
);
app.use("/api/v1", apiRateLimit, apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);
