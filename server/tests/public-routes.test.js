import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { apiRouter } from "../src/routes/index.js";
import { errorHandler } from "../src/middlewares/error-handler.js";

const publicApi = express();
publicApi.use(express.json());
publicApi.use("/api/v1", apiRouter);
publicApi.use(errorHandler);

describe("public website API routes", () => {
  it("validates package identifiers before accessing the database", async () => {
    const response = await request(publicApi)
      .get("/api/v1/packages/not-an-object-id")
      .expect(400);

    expect(response.body.errors[0].code).toBe("VALIDATION_ERROR");
  });

  it("requires an Admin before exposing inactive categories", async () => {
    const response = await request(publicApi)
      .get("/api/v1/categories?activeOnly=false")
      .expect(401);

    expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
  });

  it("requires an Admin to review stored contact submissions", async () => {
    const response = await request(publicApi)
      .get("/api/v1/admin/contact-messages")
      .expect(401);

    expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
  });

  it("requires an Admin to list newsletter subscribers", async () => {
    const response = await request(publicApi)
      .get("/api/v1/admin/newsletter-subscriptions")
      .expect(401);

    expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
  });

  it("validates public form fields before persistence", async () => {
    const contactResponse = await request(publicApi)
      .post("/api/v1/contact")
      .send({
        name: "Amina Rahman",
        email: "amina@example.test",
        subject: "Package",
        message: "Too short.",
      })
      .expect(400);

    expect(contactResponse.body.errors[0].code).toBe("VALIDATION_ERROR");

    const newsletterResponse = await request(publicApi)
      .post("/api/v1/newsletter")
      .send({ email: "reader@example.test", consent: false })
      .expect(400);

    expect(newsletterResponse.body.errors[0].code).toBe("VALIDATION_ERROR");
  });

  it("does not claim public data was served when MongoDB is unavailable", async () => {
    const response = await request(publicApi)
      .get("/api/v1/categories")
      .expect(503);

    expect(response.body).toMatchObject({
      success: false,
      errors: [{ code: "DATABASE_UNAVAILABLE" }],
    });
  });

  it("does not claim a contact message was stored when MongoDB is unavailable", async () => {
    const response = await request(publicApi)
      .post("/api/v1/contact")
      .send({
        name: "Amina Rahman",
        email: "amina@example.test",
        subject: "Package question",
        message: "Could you share more about this catering package?",
      })
      .expect(503);

    expect(response.body).toMatchObject({
      success: false,
      errors: [{ code: "DATABASE_UNAVAILABLE" }],
    });
  });
});
