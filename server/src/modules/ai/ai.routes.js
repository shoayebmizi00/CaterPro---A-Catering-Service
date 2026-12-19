import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requireAuth } from "../../middlewares/authentication.js";
import { requireRole } from "../../middlewares/authorization.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import { sendError } from "../../utils/api-response.js";
import { env } from "../../config/env.js";
import { recommendPackagesController } from "./ai.controller.js";
import { aiRecommendationBodySchema } from "./ai.validation.js";

export const aiRouter = Router();

const RATE_LIMITED_MESSAGE =
  "The AI assistant is temporarily rate limited. Please try again shortly.";

function createUserRateLimit({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // Count per authenticated account, not per shared IP address, so one
    // customer cannot exhaust the quota of another behind the same NAT.
    keyGenerator: (request) =>
      `ai:${request.authenticatedUser?.id ?? "anonymous"}`,
    handler: (request, response) => {
      sendError(response, 429, RATE_LIMITED_MESSAGE, [
        { code: "RATE_LIMITED", message: RATE_LIMITED_MESSAGE },
      ]);
    },
  });
}

// Short burst limit and daily usage quota, both enforced before Gemini is called.
const aiShortWindowLimit = createUserRateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.GEMINI_MAX_REQUESTS_PER_WINDOW,
});
const aiDailyUsageLimit = createUserRateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: env.GEMINI_MAX_REQUESTS_PER_DAY,
});

aiRouter.post(
  "/recommendations",
  requireAuth,
  requireRole("customer"),
  aiDailyUsageLimit,
  aiShortWindowLimit,
  validateRequest({ body: aiRecommendationBodySchema }),
  recommendPackagesController,
);
