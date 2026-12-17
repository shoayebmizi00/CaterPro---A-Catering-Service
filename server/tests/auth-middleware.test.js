import express from "express";
import request from "supertest";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
} from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { env } from "../src/config/env.js";
import { requireRole, requireOwnership } from "../src/middlewares/authorization.js";
import { createRequireAuth } from "../src/middlewares/authentication.js";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { successResponse } from "../src/utils/api-response.js";

let privateKey;
let jwks;

beforeAll(async () => {
  const keyPair = await generateKeyPair("EdDSA");
  privateKey = keyPair.privateKey;
  const publicJwk = await exportJWK(keyPair.publicKey);
  jwks = createLocalJWKSet({
    keys: [{ ...publicJwk, kid: "auth-test-key", alg: "EdDSA", use: "sig" }],
  });
});

async function createToken({
  subject = "user-1",
  expiration = "5m",
  tokenUse = "caterpro-api",
  issuer = env.JWT_ISSUER,
  audience = env.JWT_AUDIENCE,
} = {}) {
  return new SignJWT({ tokenUse })
    .setProtectedHeader({ alg: "EdDSA", kid: "auth-test-key" })
    .setIssuedAt()
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(subject)
    .setExpirationTime(expiration)
    .sign(privateKey);
}

function createAuthApp(middleware, path = "/protected") {
  const app = express();
  const handlers = Array.isArray(middleware) ? middleware : [middleware];
  app.get(path, ...handlers, (request, response) => {
    response.json(
      successResponse("Access granted.", {
        userId: request.authenticatedUser.id,
      }),
    );
  });
  app.use(errorHandler);
  return app;
}

function authFor(user) {
  return createRequireAuth({
    jwks,
    loadUser: async (id) => (id === user.id ? user : null),
  });
}

describe("JWT authentication and authorization", () => {
  it("rejects requests without a bearer token", async () => {
    const response = await request(
      createAuthApp(authFor({ id: "user-1", role: "customer", status: "active" })),
    ).get("/protected");

    expect(response.status).toBe(401);
    expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
  });

  it("rejects malformed, expired, and modified tokens", async () => {
    const user = { id: "user-1", role: "customer", status: "active" };
    const app = createAuthApp(authFor(user));
    const expiredToken = await createToken({
      expiration: Math.floor(Date.now() / 1000) - 60,
    });
    const validToken = await createToken();
    const segments = validToken.split(".");
    segments[1] = Buffer.from(
      JSON.stringify({ sub: "admin", iss: env.JWT_ISSUER }),
    ).toString("base64url");
    const modifiedToken = segments.join(".");

    for (const token of ["not-a-jwt", expiredToken, modifiedToken]) {
      const response = await request(app)
        .get("/protected")
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(401);
      expect(response.body.errors[0].code).toBe("INVALID_TOKEN");
    }
  });

  it("rejects tokens without the API token-use claim", async () => {
    const token = await createToken({ tokenUse: "other-service" });
    const response = await request(
      createAuthApp(
        authFor({ id: "user-1", role: "customer", status: "active" }),
      ),
    )
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("loads the current role from the user repository, not token claims", async () => {
    const user = { id: "user-1", role: "customer", status: "active" };
    const token = await createToken();
    const response = await request(
      createAuthApp([authFor(user), requireRole("admin")]),
    )
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.errors[0].code).toBe("FORBIDDEN");
  });

  it("rejects inactive accounts after a valid token is verified", async () => {
    const token = await createToken();
    const response = await request(
      createAuthApp(
        authFor({ id: "user-1", role: "customer", status: "inactive" }),
      ),
    )
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.errors[0].code).toBe("ACCOUNT_INACTIVE");
  });

  it("rejects cross-user resource access", async () => {
    const token = await createToken();
    const ownerCheck = requireOwnership({
      loadResource: async (id) => ({ id, ownerId: "another-user" }),
      getOwnerId: (resource) => resource.ownerId,
    });
    const response = await request(
      createAuthApp(
        [authFor({ id: "user-1", role: "customer", status: "active" }), ownerCheck],
        "/resources/:id",
      ),
    )
      .get("/resources/booking-1")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.errors[0].code).toBe("FORBIDDEN");
  });
});
