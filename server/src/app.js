import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { errorResponse } from "./utils/api-response.js";
import { healthRouter } from "./routes/health.routes.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_ORIGINS,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Request-Id",
      "Idempotency-Key",
    ],
  }),
);
app.use(
  pinoHttp({
    logger,
    serializers: {
      req: (request) => ({
        id: request.id,
        method: request.method,
        url: request.url.split("?")[0],
        remoteAddress: request.remoteAddress,
      }),
      res: (response) => ({
        statusCode: response.statusCode,
      }),
    },
  }),
);
app.use(express.json({ limit: "1mb" }));

app.use("/api/v1/health", healthRouter);

app.use(
  "/api/v1",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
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
  }),
);

app.use(notFoundHandler);
app.use(errorHandler);
