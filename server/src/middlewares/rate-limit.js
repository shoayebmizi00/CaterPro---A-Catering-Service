import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { errorResponse } from "../utils/api-response.js";

export const apiRateLimit = rateLimit({
  windowMs: env.API_RATE_LIMIT_WINDOW_MS,
  limit: env.API_RATE_LIMIT_MAX,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (request) => request.path === "/health",
  handler: (request, response) => {
    response.status(429).json(
      errorResponse("Too many requests. Please try again later.", [
        {
          code: "RATE_LIMITED",
          message: "Too many requests. Please try again later.",
        },
      ]),
    );
  },
});
