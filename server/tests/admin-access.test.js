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
    keys: [{ ...publicJwk, kid: "auth-test-key", alg: "EdDSA", use: "sig" }],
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

const { apiRouter } = await import("../src/routes/index.js");

const app = express();
app.use(express.json());
app.use("/api/v1", apiRouter);
app.use(errorHandler);

const OBJECT_ID = "66f000000000000000000001";

const adminOperations = [
  ["get", "/admin/users?page=1"],
  [
    "post",
    "/admin/users",
    {
      name: "New Manager",
      email: "manager@example.test",
      password: "a-very-long-password",
    },
  ],
  ["get", `/admin/users/${OBJECT_ID}`],
  ["patch", `/admin/users/${OBJECT_ID}/role`, { role: "manager" }],
  ["patch", `/admin/users/${OBJECT_ID}/status`, { status: "inactive" }],
  ["post", `/admin/users/${OBJECT_ID}/manager-approval`, {}],
  [
    "patch",
    `/admin/users/${OBJECT_ID}/manager-application`,
    { decision: "approved" },
  ],
  ["get", "/admin/bookings?page=1"],
  ["get", `/admin/bookings/${OBJECT_ID}`],
  [
    "post",
    `/admin/bookings/${OBJECT_ID}/investigations`,
    { reason: "Refund requested by customer." },
  ],
  [
    "patch",
    `/admin/bookings/${OBJECT_ID}/issue`,
    {
      status: "Resolved",
      resolutionNote: "Resolved after administrator review.",
    },
  ],
  [
    "patch",
    `/admin/bookings/${OBJECT_ID}/cancel`,
    { reason: "Booking violates platform policy." },
  ],
  ["get", "/admin/transactions?page=1"],
  ["get", `/admin/transactions/${OBJECT_ID}`],
  [
    "post",
    `/admin/transactions/${OBJECT_ID}/investigations`,
    { reason: "Gateway receipt could not be matched." },
  ],
  ["get", "/admin/packages?page=1"],
  ["get", `/admin/packages/${OBJECT_ID}`],
  [
    "patch",
    `/admin/packages/${OBJECT_ID}`,
    {
      name: "Garden Feast",
      description: "Seasonal dishes for private events.",
      categoryId: OBJECT_ID,
      pricePerPerson: "1250.00",
      minGuestCount: 20,
      images: [],
      menuItems: [],
      additionalInformation: "",
    },
  ],
  ["patch", `/admin/packages/${OBJECT_ID}/status`, { status: "published" }],
  ["post", `/admin/packages/${OBJECT_ID}/uploads`],
  [
    "delete",
    `/admin/packages/${OBJECT_ID}/uploads`,
    { publicIds: [`caterpro/packages/${OBJECT_ID}/asset.png`] },
  ],
  ["get", "/admin/contact-messages?page=1"],
  ["get", "/admin/newsletter-subscriptions?page=1"],
  ["get", "/categories?activeOnly=false"],
  ["get", `/categories/${OBJECT_ID}?includeInactive=true`],
  [
    "post",
    "/categories",
    {
      name: "Wedding",
      slug: "wedding",
      description: "Wedding catering events.",
    },
  ],
  ["patch", `/categories/${OBJECT_ID}`, { name: "Weddings" }],
  ["delete", `/categories/${OBJECT_ID}`],
  ["get", "/analytics/admin"],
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

function call(method, path, body, token) {
  const req = request(app)[method](`/api/v1${path}`);
  if (token) req.set("Authorization", `Bearer ${token}`);
  return body === undefined ? req : req.send(body);
}

describe("admin-only API authorization", () => {
  it("denies every administrative operation to Customer and Manager accounts", async () => {
    seedUser("customer-subject", "customer");
    seedUser("manager-subject", "manager");

    const customerToken = await harness.createToken("customer-subject");
    const managerToken = await harness.createToken("manager-subject");

    for (const [method, path, body] of adminOperations) {
      for (const [role, token] of [
        ["customer", customerToken],
        ["manager", managerToken],
      ]) {
        const response = await call(method, path, body, token);
        expect(
          response.status,
          `${role.toUpperCase()} ${method.toUpperCase()} ${path}`,
        ).toBe(403);
        expect(response.body.errors[0].code).toBe("FORBIDDEN");
      }
    }
  });

  it("rejects anonymous callers before any administrative handler runs", async () => {
    for (const [method, path, body] of adminOperations) {
      const response = await call(method, path, body, undefined);
      expect(response.status, `${method.toUpperCase()} ${path}`).toBe(401);
      expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
    }
  });

  it("lets an Admin pass the role gate on every administrative operation", async () => {
    seedUser("admin-subject", "admin");
    const adminToken = await harness.createToken("admin-subject");

    for (const [method, path, body] of adminOperations) {
      const response = await call(method, path, body, adminToken);
      expect(response.status, `${method.toUpperCase()} ${path}`).not.toBe(401);
      expect(response.status, `${method.toUpperCase()} ${path}`).not.toBe(403);
    }
  });

  it("keeps inactive Admin accounts out of the administration API", async () => {
    harness.users.set("inactive-admin", {
      _id: "inactive-admin",
      name: "Inactive admin",
      email: "inactive@example.test",
      role: "admin",
      status: "inactive",
    });
    const token = await harness.createToken("inactive-admin");

    const response = await call("get", "/admin/users?page=1", undefined, token);

    expect(response.status).toBe(403);
    expect(response.body.errors[0].code).toBe("ACCOUNT_INACTIVE");
  });

  it("does not authorize roles that are not part of the platform", async () => {
    harness.users.set("unknown-role", {
      _id: "unknown-role",
      name: "Unknown role",
      email: "unknown@example.test",
      role: "superuser",
      status: "active",
    });
    const token = await harness.createToken("unknown-role");

    const response = await call("get", "/admin/users?page=1", undefined, token);

    expect(response.status).toBe(403);
    expect(response.body.errors[0].code).toBe("FORBIDDEN");
  });
});
