import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findCustomerBookingForReview: vi.fn(),
  findReviewByBooking: vi.fn(),
  insertReview: vi.fn(),
  listFeaturedReviews: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: {
    id: "customer-one",
    name: "Amina Rahman",
    role: "customer",
    status: "active",
  },
}));

vi.mock("../src/modules/reviews/reviews.repository.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    findCustomerBookingForReview:
      mocks.findCustomerBookingForReview,
    findReviewByBooking: mocks.findReviewByBooking,
    insertReview: mocks.insertReview,
    listFeaturedReviews: mocks.listFeaturedReviews,
  };
});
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

const bookingId = "66f000000000000000000042";
const reviewId = "66f000000000000000000901";

function booking(overrides = {}) {
  return {
    _id: bookingId,
    customerId: "customer-one",
    managerId: "manager-one",
    packageId: "66f000000000000000000010",
    eventType: "Wedding reception",
    bookingStatus: "Completed",
    packageSnapshot: { name: "Royal Wedding Feast" },
    ...overrides,
  };
}

describe("review routes", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    authState.user = {
      id: "customer-one",
      name: "Amina Rahman",
      role: "customer",
      status: "active",
    };
  });

  it("lists featured testimonials publicly", async () => {
    mocks.listFeaturedReviews.mockResolvedValue([
      {
        _id: reviewId,
        bookingId,
        rating: 5,
        comment: "The menu was thoughtful and the service was calm and precise.",
        customerDisplayName: "Amina R.",
        packageName: "Royal Wedding Feast",
        eventType: "Wedding reception",
        createdAt: new Date("2026-12-19T10:00:00.000Z"),
      },
    ]);

    const response = await request(testApi)
      .get("/api/v1/reviews/featured?limit=3")
      .expect(200);

    expect(mocks.listFeaturedReviews).toHaveBeenCalledWith(3);
    expect(response.body.data).toEqual([
      {
        id: reviewId,
        bookingId,
        rating: 5,
        comment: "The menu was thoughtful and the service was calm and precise.",
        customerDisplayName: "Amina R.",
        packageName: "Royal Wedding Feast",
        eventType: "Wedding reception",
        createdAt: "2026-12-19T10:00:00.000Z",
      },
    ]);
  });

  it("rejects invalid featured limits before querying storage", async () => {
    await request(testApi)
      .get("/api/v1/reviews/featured?limit=13")
      .expect(400);
    expect(mocks.listFeaturedReviews).not.toHaveBeenCalled();
  });

  it("submits a review for the signed-in customer's completed booking", async () => {
    mocks.findCustomerBookingForReview.mockResolvedValue(booking());
    mocks.findReviewByBooking.mockResolvedValue(null);
    mocks.insertReview.mockImplementation(async (document) => ({
      ...document,
      _id: reviewId,
    }));

    const response = await request(testApi)
      .post("/api/v1/reviews")
      .send({
        bookingId,
        rating: 5,
        comment: "  A warm, beautifully paced dinner from start to finish.  ",
      })
      .expect(201);

    expect(response.body.data).toMatchObject({
      id: reviewId,
      bookingId,
      rating: 5,
      comment: "A warm, beautifully paced dinner from start to finish.",
      customerDisplayName: "Amina R.",
      packageName: "Royal Wedding Feast",
    });
    expect(mocks.insertReview).toHaveBeenCalledWith(
      expect.objectContaining({
        bookingId,
        customerId: "customer-one",
        managerId: "manager-one",
        rating: 5,
        packageName: "Royal Wedding Feast",
        customerDisplayName: "Amina R.",
      }),
    );
  });

  it("rejects reviews for bookings that are not Completed", async () => {
    mocks.findCustomerBookingForReview.mockResolvedValue(
      booking({ bookingStatus: "Confirmed" }),
    );

    const response = await request(testApi)
      .post("/api/v1/reviews")
      .send({
        bookingId,
        rating: 4,
        comment: "The planning process was clear and easy to follow.",
      })
      .expect(422);

    expect(response.body.errors[0].code).toBe("REVIEW_NOT_ELIGIBLE");
    expect(mocks.insertReview).not.toHaveBeenCalled();
  });

  it("rejects duplicate reviews and bookings owned by another customer", async () => {
    mocks.findCustomerBookingForReview.mockResolvedValueOnce(booking());
    mocks.findReviewByBooking.mockResolvedValueOnce({
      _id: reviewId,
      bookingId,
    });

    const duplicate = await request(testApi)
      .post("/api/v1/reviews")
      .send({
        bookingId,
        rating: 4,
        comment: "The planning process was clear and easy to follow.",
      })
      .expect(409);
    expect(duplicate.body.errors[0].code).toBe("REVIEW_ALREADY_SUBMITTED");

    mocks.findCustomerBookingForReview.mockResolvedValueOnce(null);
    const missing = await request(testApi)
      .post("/api/v1/reviews")
      .send({
        bookingId,
        rating: 4,
        comment: "The planning process was clear and easy to follow.",
      })
      .expect(404);
    expect(missing.body.errors[0].code).toBe("BOOKING_NOT_FOUND");
    expect(mocks.insertReview).not.toHaveBeenCalled();
  });

  it("validates review payloads strictly", async () => {
    await request(testApi)
      .post("/api/v1/reviews")
      .send({
        bookingId: "not-an-object-id",
        rating: 9,
        comment: "short",
      })
      .expect(400);
    await request(testApi)
      .post("/api/v1/reviews")
      .send({
        bookingId,
        rating: 5,
        comment: "A valid length review comment.",
        extra: "not allowed",
      })
      .expect(400);
    expect(mocks.insertReview).not.toHaveBeenCalled();
  });

  it("allows only customers to read booking reviews and submit reviews", async () => {
    mocks.findCustomerBookingForReview.mockResolvedValue(booking());
    mocks.findReviewByBooking.mockResolvedValue({
      _id: reviewId,
      bookingId,
      rating: 5,
      comment: "The menu was thoughtful and the service was calm and precise.",
      customerDisplayName: "Amina R.",
      packageName: "Royal Wedding Feast",
      eventType: "Wedding reception",
      createdAt: new Date("2026-12-19T10:00:00.000Z"),
    });

    const existing = await request(testApi)
      .get(`/api/v1/reviews/booking/${bookingId}`)
      .expect(200);
    expect(existing.body.data.id).toBe(reviewId);

    authState.user = {
      id: "manager-one",
      name: "Manager",
      role: "manager",
      status: "active",
    };
    await request(testApi)
      .get(`/api/v1/reviews/booking/${bookingId}`)
      .expect(403);
    await request(testApi)
      .post("/api/v1/reviews")
      .send({
        bookingId,
        rating: 5,
        comment: "The menu was thoughtful and the service was calm and precise.",
      })
      .expect(403);
  });
});
