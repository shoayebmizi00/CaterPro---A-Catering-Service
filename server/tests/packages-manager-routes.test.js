import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => ({
  user: {
    id: "66f000000000000000000002",
    role: "customer",
  },
}));

vi.mock("../src/middlewares/authentication.js", () => ({
  requireAuth: (request, response, next) => {
    request.authenticatedUser = authState.user;
    next();
  },
}));

const { apiRouter } = await import("../src/routes/index.js");
const { errorHandler } = await import("../src/middlewares/error-handler.js");

const testApi = express();
testApi.use(express.json());
testApi.use("/api/v1", apiRouter);
testApi.use(errorHandler);

describe("manager package route authorization", () => {
  beforeEach(() => {
    authState.user.role = "customer";
  });

  it("denies package access to authenticated Customers", async () => {
    const response = await request(testApi)
      .get("/api/v1/manager/packages")
      .expect(403);

    expect(response.body.errors[0].code).toBe("FORBIDDEN");
  });

  it("rejects privileged and unknown fields before reaching package storage", async () => {
    authState.user.role = "manager";
    const response = await request(testApi)
      .post("/api/v1/manager/packages")
      .send({
        name: "Garden Feast",
        managerId: "66f000000000000000000003",
      })
      .expect(400);

    expect(response.body.errors[0].code).toBe("VALIDATION_ERROR");
  });

  it("requires a file for manager image uploads", async () => {
    authState.user.role = "manager";
    const response = await request(testApi)
      .post("/api/v1/manager/packages/uploads")
      .expect(400);

    expect(response.body.errors[0].code).toBe("IMAGE_REQUIRED");
  });
});
