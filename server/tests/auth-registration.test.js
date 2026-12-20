import { randomBytes } from "node:crypto";
import express from "express";
import { MongoClient } from "mongodb";
import request from "supertest";
import { createLocalJWKSet, jwtVerify } from "jose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { toNodeHandler } from "better-auth/node";
import { createBetterAuth } from "../src/auth/better-auth.js";
import { createRequireAuth } from "../src/middlewares/authentication.js";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { getCurrentUser } from "../src/modules/auth/auth.controller.js";
import { env } from "../src/config/env.js";
import { toBetterAuthMongoId } from "../src/utils/better-auth-id.js";

const testMongoUri = process.env.AUTH_TEST_MONGODB_URI;
const testRunId = randomBytes(8).toString("hex");
const describeMongo = describe.skipIf(!testMongoUri);

describeMongo("Better Auth MongoDB registration and token integration", () => {
  let client;
  let database;
  let authApp;
  let expressApi;
  let registeredUser;
  const testEmails = new Set();

  function createTestEmail(label) {
    const email = `auth-test-${testRunId}-${label}-${randomBytes(4).toString("hex")}@example.invalid`;
    testEmails.add(email);
    return email;
  }

  beforeAll(async () => {
    client = new MongoClient(testMongoUri);
    await client.connect();
    database = client.db(env.MONGODB_DB_NAME);

    const auth = createBetterAuth({ database, mongoClient: client });
    authApp = express();
    authApp.all("/api/auth/*splat", toNodeHandler(auth));
    authApp.use(express.json());

    const jwksResponse = await request(authApp).get("/api/auth/jwks");
    expect(jwksResponse.status).toBe(200);
    const jwks = createLocalJWKSet(jwksResponse.body);

    const loadUser = async (id) =>
      database.collection("users").findOne(
        { _id: toBetterAuthMongoId(id) },
        {
          projection: {
            _id: 1,
            name: 1,
            email: 1,
            image: 1,
            phone: 1,
            role: 1,
            status: 1,
          },
        },
      );
    const apiAuth = createRequireAuth({ jwks, loadUser });

    expressApi = express();
    expressApi.get("/api/v1/auth/me", apiAuth, getCurrentUser);
    expressApi.use(errorHandler);
  }, 30000);

  afterAll(async () => {
    try {
      if (database && testEmails.size > 0) {
        const emails = [...testEmails];
        const users = await database
          .collection("users")
          .find({ email: { $in: emails } }, { projection: { _id: 1 } })
          .toArray();
        const userIds = users.map((user) => user._id);

        await Promise.all([
          database.collection("users").deleteMany({ email: { $in: emails } }),
          database.collection("accounts").deleteMany({
            userId: { $in: userIds },
          }),
          database.collection("sessions").deleteMany({
            userId: { $in: userIds },
          }),
          database.collection("verifications").deleteMany({
            identifier: { $in: emails },
          }),
        ]);
      }
    } finally {
      if (client) {
        await client.close();
      }
    }
  }, 30000);

  it("creates only a customer despite attempted privileged registration fields", async () => {
    const email = createTestEmail("customer");
    const response = await request(authApp)
      .post("/api/auth/sign-up/email")
      .set("Origin", env.CLIENT_ORIGINS[0])
      .send({
        name: "Test Customer",
        email,
        password: "A-long-test-password-2026",
        phone: "+8801712345678",
        image: "https://images.example.invalid/customer.png",
        role: "admin",
        status: "inactive",
      });

    expect(response.status).toBeLessThan(400);
    registeredUser = response.body.user;
    expect(registeredUser).toMatchObject({
      email,
      role: "customer",
      status: "active",
      phone: "+8801712345678",
    });
  });

  it("ignores a requested Manager role during public registration", async () => {
    const response = await request(authApp)
      .post("/api/auth/sign-up/email")
      .set("Origin", env.CLIENT_ORIGINS[0])
      .send({
        name: "Test Manager",
        email: createTestEmail("manager"),
        password: "A-long-test-password-2026",
        role: "manager",
      });

    expect(response.status).toBeLessThan(400);
    expect(response.body.user.role).toBe("customer");
  });

  it("records a Manager application without granting manager privileges", async () => {
    const email = createTestEmail("manager-application");
    const response = await request(authApp)
      .post("/api/auth/sign-up/email")
      .set("Origin", env.CLIENT_ORIGINS[0])
      .send({
        name: "Test Applicant",
        email,
        password: "A-long-test-password-2026",
        requestedRole: "manager",
        applicationBusinessName: "Test Catering",
        applicationMessage: "We serve local events.",
        role: "admin",
        managerApplicationStatus: "approved",
      });

    expect(response.status).toBeLessThan(400);
    expect(response.body.user).toMatchObject({
      role: "customer",
      status: "active",
      managerApplicationStatus: "pending",
      managerApplicationBusinessName: "Test Catering",
    });
    expect(response.body.user.managerApplicationStatus).not.toBe("approved");
  });

  it("rejects duplicate email registration", async () => {
    const response = await request(authApp)
      .post("/api/auth/sign-up/email")
      .set("Origin", env.CLIENT_ORIGINS[0])
      .send({
        name: "Duplicate Customer",
        email: registeredUser.email,
        password: "Another-long-password-2026",
      });

    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it("rejects passwords below the configured minimum", async () => {
    const email = createTestEmail("short-password");
    const response = await request(authApp)
      .post("/api/auth/sign-up/email")
      .set("Origin", env.CLIENT_ORIGINS[0])
      .send({ name: "Short Password", email, password: "short" });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await database.collection("users").findOne({ email })).toBeNull();
  });

  it("issues a Better Auth JWT accepted by Express authorization", async () => {
    const login = await request(authApp)
      .post("/api/auth/sign-in/email")
      .set("Origin", env.CLIENT_ORIGINS[0])
      .send({
        email: registeredUser.email,
        password: "A-long-test-password-2026",
      });
    expect(login.status).toBeLessThan(400);

    const cookies = login.headers["set-cookie"];
    expect(cookies).toBeDefined();
    const cookieHeader = (Array.isArray(cookies) ? cookies : [cookies])
      .map((cookie) => cookie.split(";")[0])
      .join("; ");

    const tokenResponse = await request(authApp)
      .get("/api/auth/token")
      .set("Cookie", cookieHeader)
      .set("Origin", env.CLIENT_ORIGINS[0]);
    expect(tokenResponse.status).toBe(200);

    const token = tokenResponse.body.token;
    const jwksResponse = await request(authApp).get("/api/auth/jwks");
    const jwks = createLocalJWKSet(jwksResponse.body);
    const { payload } = await jwtVerify(token, jwks, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      algorithms: ["EdDSA"],
    });
    expect(payload.sub).toBe(registeredUser.id);
    expect(payload.tokenUse).toBe("caterpro-api");

    const protectedResponse = await request(expressApi)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(
      protectedResponse.status,
      JSON.stringify(protectedResponse.body.errors),
    ).toBe(200);
    expect(protectedResponse.body.data).toMatchObject({
      id: registeredUser.id,
      role: "customer",
      status: "active",
    });
  });

  it("does not issue API tokens without a Better Auth session", async () => {
    const response = await request(authApp).get("/api/auth/token");
    expect(response.status).toBeGreaterThanOrEqual(400);
  });
});
