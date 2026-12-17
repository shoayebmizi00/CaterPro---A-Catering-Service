import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { MongoNetworkError } from "mongodb";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { AppError } from "../src/utils/app-error.js";

const errorApp = express();
errorApp.get("/unauthorized", (request, response, next) => {
  next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
});
errorApp.get("/forbidden", (request, response, next) => {
  next(new AppError(403, "FORBIDDEN", "Access is forbidden."));
});
errorApp.get("/missing", (request, response, next) => {
  next(new AppError(404, "RESOURCE_NOT_FOUND", "The resource was not found."));
});
errorApp.get("/duplicate", (request, response, next) => {
  next(
    Object.assign(new Error("private duplicate database detail"), {
      code: 11000,
      keyValue: { email: "private@example.test" },
    }),
  );
});
errorApp.get("/database", (request, response, next) => {
  next(new MongoNetworkError("mongodb://private-host/secret"));
});
errorApp.get("/unexpected", (request, response, next) => {
  next(new Error("private stack detail"));
});
errorApp.use(errorHandler);

describe("central error handling", () => {
  it.each([
    ["/unauthorized", 401, "UNAUTHENTICATED"],
    ["/forbidden", 403, "FORBIDDEN"],
    ["/missing", 404, "RESOURCE_NOT_FOUND"],
    ["/duplicate", 409, "DUPLICATE_RESOURCE"],
    ["/database", 503, "DATABASE_UNAVAILABLE"],
    ["/unexpected", 500, "INTERNAL_ERROR"],
  ])("maps %s to a safe %i response", async (path, status, code) => {
    const response = await request(errorApp).get(path);

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({
      success: false,
      errors: [{ code }],
    });
    expect(JSON.stringify(response.body)).not.toContain("private");
    expect(response.body.stack).toBeUndefined();
  });
});
