import express from "express";
import request from "supertest";
import { beforeEach, describe, it, vi } from "vitest";

const authState = vi.hoisted(() => ({
  user: { id: "customer-one", role: "customer", status: "active" },
}));

vi.mock("../src/middlewares/authentication.js", () => ({
  requireAuth: (request, response, next) => {
    request.authenticatedUser = authState.user;
    next();
  },
}));

vi.mock("../src/modules/ai/ai.service.js", () => ({
  recommendPackages: vi.fn(async ({ message }) => ({
    answer: `Recommendation received: ${message}`,
    recommendations: [],
    requirements: {},
    missingRequirements: [],
  })),
}));

const { aiRouter } = await import("../src/modules/ai/ai.routes.js");
const { errorHandler } = await import("../src/middlewares/error-handler.js");

const testApi = express();
testApi.use(express.json());
testApi.use("/api/v1/ai", aiRouter);
testApi.use(errorHandler);

describe("AI recommendation route", () => {
  beforeEach(() => {
    authState.user = {
      id: "customer-one",
      role: "customer",
      status: "active",
    };
  });

  it("validates message length and strict context fields", async () => {
    await request(testApi)
      .post("/api/v1/ai/recommendations")
      .send({
        message: "A",
        context: { role: "admin" },
      })
      .expect(400);

    await request(testApi)
      .post("/api/v1/ai/recommendations")
      .send({
        message: "Birthday for 80 guests with a 40000 BDT budget",
        context: { guestCount: 80, budget: "40000.00" },
      })
      .expect(200);
  });
});
