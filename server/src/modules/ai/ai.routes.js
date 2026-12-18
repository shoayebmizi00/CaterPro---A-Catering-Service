import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requireAuth } from "../../middlewares/authentication.js";
import { validateRequest } from "../../middlewares/validate-request.js";
import { errorResponse } from "../../utils/api-response.js";
import { env } from "../../config/env.js";
import { recommendPackagesController } from "./ai.controller.js";
import { aiRecommendationBodySchema } from "./ai.validation.js";

export const aiRouter = Router();

const aiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.GEMINI_MAX_REQUESTS_PER_WINDOW,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (request, response) =>
    errorResponse(
      response,
      429,
      "RATE_LIMITED",
      "The AI assistant is temporarily rate limited. Please try again shortly.",
      request.requestId,
    ),
});

aiRouter.post(
  "/recommendations",
  aiRateLimit,
  requireAuth,
  validateRequest({ body: aiRecommendationBodySchema }),
  recommendPackagesController,
);
