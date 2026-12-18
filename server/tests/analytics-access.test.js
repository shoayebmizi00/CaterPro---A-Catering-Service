import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { errorHandler } from "../src/middlewares/error-handler.js";

const harness = vi.hoisted(() => ({
  users: new Map(),
  createToken: null,
}));

vi.mock("../src/middlewares/authentication.js", async (importOriginal) => {
  const actual = await importOriginal();
  const { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } =
    await import("jose");
  const { env } = await import("../src/config/env.js");

  const keyPair = await generateKeyPair("EdDSA");
  const publicJwk = await exportJWK(keyPair.publicKey);
  const jwks = createLocalJWKSet({
    keys: [
      { ...publicJwk, kid: "auth-test-key", alg: "EdDSA", use: "sig" },
    ],
  });

  harness.createToken = (subject) =>
    new SignJWT({ tokenUse: "caterpro-api" })
      .setProtectedHeader({ alg: "EdDSA", kid: "auth-test-key" })
      .setIssuedAt()
      .setIssuer(env.JWT_ISSUER)
      .setAudience(env.JWT_AUDIENCE)
      .setSubject(subject)
      .setExpirationTime("5m")
      .sign(keyPair.privateKey);

  const requireAuth = actual.createRequireAuth({
    jwks,
    loadUser: async (userId) => harness.users.get(userId) ?? null,
  });

  return { ...actual, requireAuth };
});

const repositories = vi.hoisted(() => ({
  getCustomerAnalytics: vi.fn(),
  getManagerAnalytics: vi.fn(),
  getAdminAnalytics: vi.fn(),
}));

vi.mock(
  "../src/modules/analytics/customer-analytics.repository.js",
  () => ({ getCustomerAnalytics: repositories.getCustomerAnalytics }),
);
vi.mock(
  "../src/modules/analytics/manager-analytics.repository.js",
  () => ({ getManagerAnalytics: repositories.getManagerAnalytics }),
);
vi.mock("../src/modules/analytics/admin-analytics.repository.js", () => ({
  getAdminAnalytics: repositories.getAdminAnalytics,
}));

const { apiRouter } = await import("../src/routes/index.js");

const app = express();
app.use(express.json());
app.use("/api/v1", apiRouter);
app.use(errorHandler);

const endpoints = [
  "/analytics/customer",
  "/analytics/manager",
  "/analytics/admin",
];

function seedUser(id, role) {
  harness.users.set(id, {
    _id: id,
    name: `${role} account`,
    email: `${id}@example.test`,
    role,
    status: "active",
  });
}

function call(path, token) {
  const req = request(app).get(`/api/v1${path}`);
  if (token) req.set("Authorization", `Bearer ${token}`);
  return req;
}

describe("analytics endpoint authorization", () => {
  it("rejects anonymous callers on every analytics endpoint", async () => {
    for (const path of endpoints) {
      const response = await call(path);
      expect(response.status, path).toBe(401);
      expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
    }
    expect(repositories.getCustomerAnalytics).not.toHaveBeenCalled();
    expect(repositories.getManagerAnalytics).not.toHaveBeenCalled();
    expect(repositories.getAdminAnalytics).not.toHaveBeenCalled();
  });

  it("lets each role read only its own analytics", async () => {
    seedUser("customer-subject", "customer");
    seedUser("manager-subject", "manager");
    seedUser("admin-subject", "admin");

    const tokens = {
      customer: await harness.createToken("customer-subject"),
      manager: await harness.createToken("manager-subject"),
      admin: await harness.createToken("admin-subject"),
    };
    const allowed = {
      customer: "/analytics/customer",
      manager: "/analytics/manager",
      admin: "/analytics/admin",
    };

    for (const [role, token] of Object.entries(tokens)) {
      for (const path of endpoints) {
        const response = await call(path, token);
        if (path === allowed[role]) {
          expect(response.status, `${role} → ${path}`).not.toBe(401);
          expect(response.status, `${role} → ${path}`).not.toBe(403);
        } else {
          expect(response.status, `${role} → ${path}`).toBe(403);
          expect(response.body.errors[0].code).toBe("FORBIDDEN");
        }
      }
    }
  });

  it("scopes every analytics query to the authenticated account", async () => {
    repositories.getCustomerAnalytics.mockResolvedValue({ totalBookings: 0 });
    repositories.getManagerAnalytics.mockResolvedValue({ totalPackages: 0 });
    repositories.getAdminAnalytics.mockResolvedValue({ totalCustomers: 0 });

    await call(
      "/analytics/customer",
      await harness.createToken("customer-subject"),
    );
    expect(repositories.getCustomerAnalytics).toHaveBeenCalledWith(
      "customer-subject",
    );

    await call(
      "/analytics/manager",
      await harness.createToken("manager-subject"),
    );
    expect(repositories.getManagerAnalytics).toHaveBeenCalledWith(
      "manager-subject",
    );

    await call("/analytics/admin", await harness.createToken("admin-subject"));
    expect(repositories.getAdminAnalytics).toHaveBeenCalled();

    // a Manager token can never drive the customer or admin aggregations
    expect(repositories.getCustomerAnalytics).toHaveBeenCalledTimes(1);
    expect(repositories.getAdminAnalytics).toHaveBeenCalledTimes(1);
  });
});
