import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const rootEnvPath = fileURLToPath(new URL("../../../.env", import.meta.url));
dotenv.config({ path: rootEnvPath });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  CLIENT_ORIGINS: z.string().default("http://localhost:3000"),
  MONGODB_URI: z
    .string()
    .min(1, "must not be empty")
    .default("mongodb://127.0.0.1:27017/caterpro"),
  MONGODB_DB_NAME: z.string().min(1).default("caterpro"),
  MONGODB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(250).max(30000).default(3000),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid server environment configuration: ${issues}`);
}

export const env = Object.freeze({
  ...parsedEnv.data,
  CLIENT_ORIGINS: parsedEnv.data.CLIENT_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
});
