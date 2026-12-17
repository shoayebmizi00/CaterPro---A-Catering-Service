import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

describe("GET /api/v1/health", () => {
  it("reports application and database status without exposing configuration", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toMatch(/^[a-zA-Z0-9._-]{1,128}$/);
    expect(response.body).toMatchObject({
      success: true,
      message: "Health status retrieved.",
      data: {
        application: { status: "ok" },
        database: {
          status: expect.stringMatching(/^(connected|disconnected)$/),
        },
      },
      meta: {},
    });
    expect(JSON.stringify(response.body)).not.toContain("MONGODB_URI");
    expect(JSON.stringify(response.body)).not.toContain("mongodb://");
  });

  it("returns the standard error envelope for unknown routes", async () => {
    const response = await request(app).get("/api/v1/not-a-route");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      errors: [{ code: "NOT_FOUND" }],
    });
  });
});
