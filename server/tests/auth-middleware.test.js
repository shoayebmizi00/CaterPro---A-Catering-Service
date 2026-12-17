import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { authorizeRoles } from "../src/middlewares/authorization.js";
import { requireAuthentication } from "../src/middlewares/authentication.js";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { successResponse } from "../src/utils/api-response.js";

function createAuthApp(middleware, authenticatedUser) {
  const app = express();
  app.use((request, response, next) => {
    request.authenticatedUser = authenticatedUser;
    next();
  });
  app.get("/protected", middleware, (request, response) => {
    response.json(successResponse("Access granted."));
  });
  app.use(errorHandler);
  return app;
}

describe("authentication and authorization interfaces", () => {
  it("fails closed while authentication is not configured", async () => {
    const response = await request(createAuthApp(requireAuthentication())).get(
      "/protected",
    );

    expect(response.status).toBe(503);
    expect(response.body.errors[0].code).toBe("AUTHENTICATION_NOT_CONFIGURED");
  });

  it("requires a server-authenticated identity before checking roles", async () => {
    const response = await request(createAuthApp(authorizeRoles("Admin"))).get(
      "/protected",
    );

    expect(response.status).toBe(401);
    expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
  });

  it("rejects authenticated identities without an allowed role", async () => {
    const response = await request(
      createAuthApp(authorizeRoles("Admin"), {
        id: "user-1",
        role: "Customer",
      }),
    ).get("/protected");

    expect(response.status).toBe(403);
    expect(response.body.errors[0].code).toBe("FORBIDDEN");
  });
});
