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
        imageStorage: {
          status: expect.stringMatching(/^(configured|not_configured)$/),
          provider: expect.stringMatching(/^(cloudinary|imgbb|local)$|^$/),
        },
      },
      meta: {},
    });
    expect(JSON.stringify(response.body)).not.toContain("MONGODB_URI");
    expect(JSON.stringify(response.body)).not.toContain("mongodb://");
    expect(JSON.stringify(response.body)).not.toContain("CLOUDINARY_API_SECRET");
    expect(JSON.stringify(response.body)).not.toContain("IMGBB_API_KEY");
  });

  it("returns the standard error envelope for unknown routes", async () => {
    const response = await request(app).get("/api/v1/not-a-route");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      errors: [{ code: "NOT_FOUND" }],
    });
  });

  describe("health probes", () => {
    it("reports liveness without requiring database readiness", async () => {
      const response = await request(app).get("/api/v1/health/live");

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        success: true,
        data: { application: { status: "ok" } },
      });
    });

    it("returns 503 from readiness when the database is disconnected", async () => {
      const response = await request(app).get("/api/v1/health/ready");

      expect(response.status).toBe(503);
      expect(response.body).toMatchObject({
        success: false,
        errors: [{ code: "NOT_READY" }],
      });
    });
  });
});
