import cors from "cors";
import helmet from "helmet";
import { env } from "../config/env.js";

export const securityHeaders = helmet();

export const corsPolicy = cors({
  origin: env.CLIENT_ORIGINS,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Request-Id",
    "Idempotency-Key",
  ],
});
