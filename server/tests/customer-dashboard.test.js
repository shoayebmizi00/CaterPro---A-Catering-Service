import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCustomerAnalytics: vi.fn(),
  findProfile: vi.fn(),
  updateProfile: vi.fn(),
  listCustomerPayments: vi.fn(),
  listUserNotifications: vi.fn(),
  markAllUserNotificationsRead: vi.fn(),
  markUserNotificationRead: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: { id: "customer-one", role: "customer", status: "active" },
}));

vi.mock("../src/modules/analytics/customer-analytics.repository.js", () => ({
  getCustomerAnalytics: mocks.getCustomerAnalytics,
}));
vi.mock("../src/modules/profiles/profiles.repository.js", () => ({
  findProfile: mocks.findProfile,
  updateProfile: mocks.updateProfile,
}));
vi.mock("../src/modules/payments/payments.repository.js", () => ({
  listCustomerPayments: mocks.listCustomerPayments,
}));
vi.mock("../src/modules/notifications/notifications.repository.js", () => ({
  listUserNotifications: mocks.listUserNotifications,
  markAllUserNotificationsRead: mocks.markAllUserNotificationsRead,
  markUserNotificationRead: mocks.markUserNotificationRead,
}));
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

describe("customer dashboard APIs", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    authState.user = {
      id: "customer-one",
      role: "customer",
      status: "active",
    };
  });

  it("loads aggregate overview data for the authenticated Customer only", async () => {
    mocks.getCustomerAnalytics.mockResolvedValue({
      totalBookings: 4,
      pendingRequests: 1,
      confirmedBookings: 2,
      completedEvents: 1,
      totalAmountPaid: "1200.00",
      recentBookings: [],
    });

    const response = await request(testApi)
      .get("/api/v1/analytics/customer")
      .expect(200);

    expect(mocks.getCustomerAnalytics).toHaveBeenCalledWith("customer-one");
    expect(response.body.data.totalAmountPaid).toBe("1200.00");
  });

  it("denies customer analytics and payment history to other roles", async () => {
    authState.user.role = "manager";
    await request(testApi).get("/api/v1/analytics/customer").expect(403);
    await request(testApi).get("/api/v1/payments").expect(403);
    expect(mocks.getCustomerAnalytics).not.toHaveBeenCalled();
    expect(mocks.listCustomerPayments).not.toHaveBeenCalled();
  });

  it("scopes payment and notification queries to the authenticated user", async () => {
    mocks.listCustomerPayments.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    mocks.listUserNotifications.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0, unreadCount: 0 },
    });

    await request(testApi).get("/api/v1/payments?page=1").expect(200);
    await request(testApi)
      .get("/api/v1/notifications?isRead=false")
      .expect(200);

    expect(mocks.listCustomerPayments).toHaveBeenCalledWith(
      "customer-one",
      expect.objectContaining({ page: 1, limit: 10 }),
    );
    expect(mocks.listUserNotifications).toHaveBeenCalledWith(
      "customer-one",
      expect.objectContaining({ page: 1, isRead: "false" }),
    );
  });

  it("allows allowlisted profile fields but rejects role mass assignment", async () => {
    mocks.updateProfile.mockResolvedValue({
      id: "customer-one",
      name: "Amina Rahman",
      role: "customer",
    });

    await request(testApi)
      .patch("/api/v1/profiles/me")
      .send({ name: "Amina Rahman", role: "admin" })
      .expect(400);

    await request(testApi)
      .patch("/api/v1/profiles/me")
      .send({ name: "Amina Rahman" })
      .expect(200);

    expect(mocks.updateProfile).toHaveBeenCalledWith("customer-one", {
      name: "Amina Rahman",
    });
  });

  it("marks only the authenticated user's notification as read", async () => {
    mocks.markUserNotificationRead.mockResolvedValue({
      id: "66f000000000000000000001",
      isRead: true,
    });

    await request(testApi)
      .patch("/api/v1/notifications/66f000000000000000000001/read")
      .expect(200);

    expect(mocks.markUserNotificationRead).toHaveBeenCalledWith(
      "customer-one",
      "66f000000000000000000001",
    );
  });

  it("rejects uploaded profile images without a supported image signature", async () => {
    const response = await request(testApi)
      .post("/api/v1/profiles/me/image")
      .attach("file", Buffer.from("not an image"), {
        filename: "avatar.jpg",
        contentType: "image/jpeg",
      })
      .expect(400);

    expect(response.body.errors[0].code).toBe("INVALID_IMAGE");
  });
});
