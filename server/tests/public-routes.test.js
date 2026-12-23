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

  it("protects manager package and image endpoints", async () => {
    await request(publicApi).get("/api/v1/manager/packages").expect(401);
    await request(publicApi)
      .post("/api/v1/manager/packages")
      .send({})
      .expect(401);
    await request(publicApi)
      .post("/api/v1/manager/packages/uploads")
      .expect(401);
  });

  it("protects package moderation and editing endpoints from unauthenticated callers", async () => {
    await request(publicApi).get("/api/v1/admin/packages").expect(401);
    await request(publicApi)
      .patch("/api/v1/admin/packages/66f000000000000000000001")
      .send({
        name: "Garden Feast",
        description: "Seasonal dishes for private events.",
        categoryId: "66f000000000000000000002",
        pricePerPerson: "1250.00",
        minGuestCount: 20,
        images: [],
        menuItems: [],
        additionalInformation: "",
      })
      .expect(401);
    await request(publicApi)
      .patch("/api/v1/admin/packages/66f000000000000000000001/status")
      .send({ status: "archived" })
      .expect(401);
  });

  it("uses the featured endpoint and validates its query allowlist", async () => {
    const response = await request(publicApi)
      .get("/api/v1/packages/featured?sort=name")
      .expect(400);

    expect(response.body.errors[0].field).toBe("sort");
  });

  it("validates category identifiers before database access", async () => {
    const response = await request(publicApi)
      .get("/api/v1/categories/not-an-object-id")
      .expect(400);

    expect(response.body.errors[0].code).toBe("VALIDATION_ERROR");
  });

  it("requires an Admin to inspect inactive categories", async () => {
    const response = await request(publicApi)
      .get("/api/v1/categories/66f000000000000000000001?includeInactive=true")
      .expect(401);

    expect(response.body.errors[0].code).toBe("UNAUTHENTICATED");
  });

  it("requires an Admin for category mutations", async () => {
    await request(publicApi)
      .post("/api/v1/categories")
      .send({
        name: "Wedding",
        slug: "wedding",
      })
      .expect(401);

    await request(publicApi)
      .patch("/api/v1/categories/66f000000000000000000001")
      .send({ name: "Weddings" })
      .expect(401);

    await request(publicApi)
      .delete("/api/v1/categories/66f000000000000000000001")
      .expect(401);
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
