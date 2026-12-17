import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createAuthRateLimit } from "../src/middlewares/rate-limit.js";

describe("authentication rate limiting", () => {
  it("limits repeated credential attempts and returns the API error shape", async () => {
    const app = express();
    app.post(
      "/sign-in/email",
      createAuthRateLimit({ windowMs: 60_000, limit: 10 }),
      (_request, response) => {
        response.sendStatus(200);
      },
    );

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await request(app).post("/sign-in/email").expect(200);
    }

    const limited = await request(app).post("/sign-in/email").expect(429);
    expect(limited.body).toMatchObject({
      success: false,
      errors: [{ code: "RATE_LIMITED" }],
    });
  });
});
