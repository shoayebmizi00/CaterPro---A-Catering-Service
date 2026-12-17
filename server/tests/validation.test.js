import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { validateRequest } from "../src/middlewares/validate-request.js";
import { successResponse } from "../src/utils/api-response.js";

const validationApp = express();
validationApp.use(express.json());
validationApp.post(
  "/validated",
  validateRequest({
    body: z.object({
      email: z.email(),
    }),
  }),
  (request, response) => {
    response.json(successResponse("Validated.", request.validated.body));
  },
);
validationApp.use(errorHandler);

describe("request validation middleware", () => {
  it("passes parsed and validated request fields to the handler", async () => {
    const response = await request(validationApp)
      .post("/validated")
      .send({ email: "customer@example.test" });

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe("customer@example.test");
  });

  it("returns field errors for invalid input", async () => {
    const response = await request(validationApp)
      .post("/validated")
      .send({ email: "not-an-email" });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      errors: [
        {
          code: "VALIDATION_ERROR",
          field: "email",
        },
      ],
    });
  });
});
