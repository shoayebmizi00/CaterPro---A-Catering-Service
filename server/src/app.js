import express from "express";
import { handleAuthRequest } from "./auth/auth-handler.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFoundHandler } from "./middlewares/not-found.js";
import { apiRateLimit, authRateLimit } from "./middlewares/rate-limit.js";
import { requestIdMiddleware } from "./middlewares/request-id.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { corsPolicy, securityHeaders } from "./middlewares/security.js";
import { apiRouter } from "./routes/index.js";

export const app = express();

app.disable("x-powered-by");
app.use(requestIdMiddleware);
app.use(requestLogger());
app.use(securityHeaders);
app.use(corsPolicy);
app.use(
  [
    "/api/auth/sign-in/email",
    "/api/auth/sign-in/social",
    "/api/auth/sign-up/email",
  ],
  authRateLimit,
);
app.all("/api/auth/*splat", apiRateLimit, handleAuthRequest);
app.use(express.json({ limit: env.REQUEST_BODY_LIMIT_BYTES }));
app.use("/api/v1", apiRateLimit, apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);
