import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../src/utils/app-error.js";

const authState = vi.hoisted(() => ({
  authenticated: true,
  user: { id: "customer-one", role: "customer", status: "active" },
}));

vi.mock("../src/middlewares/authentication.js", () => ({
  requireAuth: (request_, response, next) => {
    if (!authState.authenticated) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
      return;
    }
    request_.authenticatedUser = authState.user;
    next();
  },
}));

const serviceMock = vi.hoisted(() => ({
  recommendPackages: vi.fn(),
}));

vi.mock("../src/modules/ai/ai.service.js", () => ({
  recommendPackages: serviceMock.recommendPackages,
}));

const { aiRouter } = await import("../src/modules/ai/ai.routes.js");
const { errorHandler } = await import("../src/middlewares/error-handler.js");

const testApi = express();
testApi.use(express.json());
testApi.use("/api/v1/ai", aiRouter);
testApi.use(errorHandler);

const VALID_BODY = {
  message: "Birthday for 80 guests with a 40000 BDT budget",
};

describe("AI recommendation route", () => {
  beforeEach(() => {
    authState.authenticated = true;
    authState.user = { id: "customer-one", role: "customer", status: "active" };
    serviceMock.recommendPackages.mockReset();
    serviceMock.recommendPackages.mockResolvedValue({
      answer: "Garden Feast fits the budget.",
      recommendations: [],
      excludedPackages: [],
      requirements: {},
      missingRequirements: [],
    });
  });

  it("requires authentication", async () => {
    authState.authenticated = false;
    const response = await request(testApi)
      .post("/api/v1/ai/recommendations")
      .send(VALID_BODY);

    expect(response.status).toBe(401);
    expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
    expect(serviceMock.recommendPackages).not.toHaveBeenCalled();
  });

  it("allows only Customer accounts to ask the assistant", async () => {
    for (const role of ["manager", "admin"]) {
      authState.user = { id: `${role}-one`, role, status: "active" };
      const response = await request(testApi)
        .post("/api/v1/ai/recommendations")
        .send(VALID_BODY);
      expect(response.status, role).toBe(403);
      expect(response.body.errors[0].code).toBe("FORBIDDEN");
    }
    expect(serviceMock.recommendPackages).not.toHaveBeenCalled();

    authState.user = { id: "customer-one", role: "customer", status: "active" };
    const allowed = await request(testApi)
      .post("/api/v1/ai/recommendations")
      .send(VALID_BODY);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.answer).toMatch(/Garden Feast/);
    expect(serviceMock.recommendPackages).toHaveBeenCalledWith({
      message: VALID_BODY.message,
      context: {},
      history: [],
    });
  });

  it("validates message length and strict context fields", async () => {
    const invalid = await request(testApi)
      .post("/api/v1/ai/recommendations")
      .send({
        message: "A",
        context: { role: "admin" },
      });
    expect(invalid.status).toBe(400);
    expect(invalid.body.errors[0].code).toBe("VALIDATION_ERROR");

    const tooLong = await request(testApi)
      .post("/api/v1/ai/recommendations")
      .send({ message: "x".repeat(2001) });
    expect(tooLong.status).toBe(400);

    expect(serviceMock.recommendPackages).not.toHaveBeenCalled();
  });

  it("rate limits each Customer account independently once the window quota is spent", async () => {
    // env.GEMINI_MAX_REQUESTS_PER_WINDOW defaults to 10 requests / 15 minutes.
    authState.user = {
      id: "rate-limit-customer",
      role: "customer",
      status: "active",
    };
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await request(testApi)
        .post("/api/v1/ai/recommendations")
        .send({ message: `Birthday for 80 guests with a 40000 BDT budget ${attempt}` });
      expect(response.status, `attempt ${attempt + 1}`).toBe(200);
    }

    const limited = await request(testApi)
      .post("/api/v1/ai/recommendations")
      .send(VALID_BODY);
    expect(limited.status).toBe(429);
    expect(limited.body.errors[0].code).toBe("RATE_LIMITED");

    // A different customer is not affected by the first account's quota.
    authState.user = {
      id: "second-customer",
      role: "customer",
      status: "active",
    };
    const other = await request(testApi)
      .post("/api/v1/ai/recommendations")
      .send(VALID_BODY);
    expect(other.status).toBe(200);
    expect(serviceMock.recommendPackages).toHaveBeenCalledTimes(11);
  });
});
