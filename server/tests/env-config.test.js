import { describe, expect, it } from "vitest";
import { validateProductionEnvironment } from "../src/config/env.js";

const validProductionConfiguration = {
  NODE_ENV: "production",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "https://auth.example.com",
  GOOGLE_CLIENT_ID: "google-client-id",
  GOOGLE_CLIENT_SECRET: "google-client-secret",
  GITHUB_CLIENT_ID: "github-client-id",
  GITHUB_CLIENT_SECRET: "github-client-secret",
  SSLCOMMERZ_STORE_ID: "caterpro_sandbox_store",
  SSLCOMMERZ_STORE_PASSWORD: "caterpro_sandbox_password",
  API_PUBLIC_URL: "https://api.example.com",
  JWT_ISSUER: "https://auth.example.com",
  JWT_JWKS_URL: "https://auth.example.com/api/auth/jwks",
  CLIENT_ORIGINS: "https://app.example.com",
};

describe("production environment validation", () => {
  it("requires an explicitly configured MongoDB URI", () => {
    expect(() =>
      validateProductionEnvironment(validProductionConfiguration, {}),
    ).toThrow("MONGODB_URI to be explicitly configured");
  });

  it("accepts a configured MongoDB URI with the required production settings", () => {
    expect(() =>
      validateProductionEnvironment(validProductionConfiguration, {
        MONGODB_URI: "mongodb+srv://cluster.example.com/caterpro",
      }),
    ).not.toThrow();
  });

  it("rejects production without SSLCommerz or a public HTTPS API URL", () => {
    expect(() =>
      validateProductionEnvironment(
        { ...validProductionConfiguration, SSLCOMMERZ_STORE_ID: undefined },
        { MONGODB_URI: "mongodb+srv://cluster.example.com/caterpro" },
      ),
    ).toThrow("SSLCommerz");
    expect(() =>
      validateProductionEnvironment(
        { ...validProductionConfiguration, API_PUBLIC_URL: "http://api.example.com" },
        { MONGODB_URI: "mongodb+srv://cluster.example.com/caterpro" },
      ),
    ).toThrow("SSLCommerz");
  });
});
