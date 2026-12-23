import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";
import { parseCloudinaryUrl } from "../utils/cloudinary-url.js";

const rootEnvPath = fileURLToPath(new URL("../../../.env", import.meta.url));
dotenv.config({ path: rootEnvPath });

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  CLIENT_ORIGINS: z.string().default("http://localhost:3000"),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:5000"),
  JWT_ISSUER: z.string().url().optional(),
  JWT_AUDIENCE: z.string().min(1).default("caterpro-api"),
  JWT_JWKS_URL: z.string().url().optional(),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  GITHUB_CLIENT_ID: z.string().min(1).optional(),
  GITHUB_CLIENT_SECRET: z.string().min(1).optional(),
  CLOUDINARY_URL: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z
      .string()
      .trim()
      .refine(
        (value) => Boolean(parseCloudinaryUrl(value)),
        "CLOUDINARY_URL must use cloudinary://<api-key>:<api-secret>@<cloud-name>.",
      )
      .optional(),
  ),
  CLOUDINARY_CLOUD_NAME: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().min(1).optional(),
  ),
  CLOUDINARY_API_KEY: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().min(1).optional(),
  ),
  CLOUDINARY_API_SECRET: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().min(1).optional(),
  ),
  CLOUDINARY_UPLOAD_MAX_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(10 * 1024 * 1024)
    .default(5 * 1024 * 1024),
  IMGBB_API_KEY: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().min(1).optional(),
  ),
  IMGBB_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(15000),
  IMGBB_UPLOAD_MAX_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(32 * 1024 * 1024)
    .default(5 * 1024 * 1024),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-flash-lite-latest"),
  GEMINI_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(15000),
  GEMINI_MAX_REQUESTS_PER_WINDOW: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(10),
  GEMINI_MAX_REQUESTS_PER_DAY: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(50),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  STRIPE_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(10000),
  SSLCOMMERZ_STORE_ID: z.string().trim().min(1).optional(),
  SSLCOMMERZ_STORE_PASSWORD: z.string().min(1).optional(),
  SSLCOMMERZ_IS_LIVE: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  SSLCOMMERZ_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(15000),
  API_PUBLIC_URL: z.string().url().optional(),
  MONGODB_URI: z
    .string()
    .min(1, "must not be empty")
    .default("mongodb://127.0.0.1:27017/caterpro"),
  MONGODB_DB_NAME: z.string().min(1).default("caterpro"),
  MONGODB_CONNECT_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(250)
    .max(30000)
    .default(3000),
  API_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
  API_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100000).default(300),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(900000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(10),
  REQUEST_BODY_LIMIT_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(10 * 1024 * 1024)
    .default(1024 * 1024),
});

export function validateProductionEnvironment(
  configuration,
  rawEnvironment = process.env,
) {
  if (configuration.NODE_ENV !== "production") return;

  if (!rawEnvironment.MONGODB_URI?.trim()) {
    throw new Error(
      "Production requires MONGODB_URI to be explicitly configured.",
    );
  }

  if (
    !configuration.BETTER_AUTH_SECRET ||
    !configuration.BETTER_AUTH_URL.startsWith("https://") ||
    !configuration.GOOGLE_CLIENT_ID ||
    !configuration.GOOGLE_CLIENT_SECRET ||
    !configuration.GITHUB_CLIENT_ID ||
    !configuration.GITHUB_CLIENT_SECRET ||
    !configuration.SSLCOMMERZ_STORE_ID ||
    !configuration.SSLCOMMERZ_STORE_PASSWORD ||
    !configuration.API_PUBLIC_URL ||
    !configuration.API_PUBLIC_URL.startsWith("https://") ||
    (configuration.JWT_ISSUER &&
      !configuration.JWT_ISSUER.startsWith("https://")) ||
    (configuration.JWT_JWKS_URL &&
      !configuration.JWT_JWKS_URL.startsWith("https://")) ||
    configuration.CLIENT_ORIGINS.split(",").some(
      (origin) => !origin.trim().startsWith("https://"),
    )
  ) {
    throw new Error(
      "Production requires auth and SSLCommerz secrets, a public HTTPS API URL, Google and GitHub OAuth credentials, HTTPS URLs, and HTTPS client origins.",
    );
  }
}

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map(
      (issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`,
    )
    .join("; ");
  throw new Error(`Invalid server environment configuration: ${issues}`);
}

if (
  Boolean(parsedEnv.data.GOOGLE_CLIENT_ID) !==
  Boolean(parsedEnv.data.GOOGLE_CLIENT_SECRET)
) {
  throw new Error(
    "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together.",
  );
}

if (
  Boolean(parsedEnv.data.GITHUB_CLIENT_ID) !==
  Boolean(parsedEnv.data.GITHUB_CLIENT_SECRET)
) {
  throw new Error(
    "GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET must be configured together.",
  );
}

if (
  Boolean(parsedEnv.data.SSLCOMMERZ_STORE_ID) !==
  Boolean(parsedEnv.data.SSLCOMMERZ_STORE_PASSWORD)
) {
  throw new Error(
    "SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD must be configured together.",
  );
}

const configuredCloudinaryValues = [
  parsedEnv.data.CLOUDINARY_CLOUD_NAME,
  parsedEnv.data.CLOUDINARY_API_KEY,
  parsedEnv.data.CLOUDINARY_API_SECRET,
].filter(Boolean).length;

if (configuredCloudinaryValues > 0 && configuredCloudinaryValues < 3) {
  throw new Error(
    "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be configured together.",
  );
}

validateProductionEnvironment(parsedEnv.data, process.env);

export const env = Object.freeze({
  ...parsedEnv.data,
  JWT_ISSUER: parsedEnv.data.JWT_ISSUER ?? parsedEnv.data.BETTER_AUTH_URL,
  JWT_JWKS_URL:
    parsedEnv.data.JWT_JWKS_URL ??
    `${parsedEnv.data.BETTER_AUTH_URL.replace(/\/$/, "")}/api/auth/jwks`,
  CLIENT_ORIGINS: parsedEnv.data.CLIENT_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  API_PUBLIC_URL: (
    parsedEnv.data.API_PUBLIC_URL ?? `http://localhost:${parsedEnv.data.PORT}`
  ).replace(/\/+$/, ""),
});
