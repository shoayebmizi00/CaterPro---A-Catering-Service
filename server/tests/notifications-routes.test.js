import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  countUnreadUserNotifications: vi.fn(),
  deleteUserNotification: vi.fn(),
  listUserNotifications: vi.fn(),
  markAllUserNotificationsRead: vi.fn(),
  markUserNotificationRead: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: { id: "customer-one", role: "customer", status: "active" },
}));

vi.mock("../src/modules/notifications/notifications.repository.js", () => mocks);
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

const notificationId = "66f000000000000000000301";

describe("notification routes", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    authState.user = { id: "customer-one", role: "customer", status: "active" };
  });

  it("lists notifications for the authenticated user with validated filters", async () => {
    mocks.listUserNotifications.mockResolvedValue({
      data: [{ id: notificationId, title: "Payment successful" }],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1, unreadCount: 1 },
    });

    const response = await request(testApi)
      .get(
        "/api/v1/notifications?page=1&limit=10&isRead=false&type=PAYMENT_SUCCESSFUL&resourceType=payment",
      )
      .expect(200);

    expect(mocks.listUserNotifications).toHaveBeenCalledWith("customer-one", {
      page: 1,
      limit: 10,
      isRead: "false",
      type: "PAYMENT_SUCCESSFUL",
      resourceType: "payment",
    });
    expect(response.body.data).toEqual([
      { id: notificationId, title: "Payment successful" },
    ]);
    expect(response.body.meta.unreadCount).toBe(1);
  });

  it("rejects unsupported notification filters before querying storage", async () => {
    await request(testApi)
      .get("/api/v1/notifications?type=UNKNOWN_EVENT")
      .expect(400);
    await request(testApi)
      .get("/api/v1/notifications?limit=101")
      .expect(400);
    expect(mocks.listUserNotifications).not.toHaveBeenCalled();
  });

  it("returns unread-count scoped to the signed-in user across roles", async () => {
    mocks.countUnreadUserNotifications.mockResolvedValue({ unreadCount: 4 });

    const response = await request(testApi)
      .get("/api/v1/notifications/unread-count")
      .expect(200);

    expect(response.body.data).toEqual({ unreadCount: 4 });
    expect(mocks.countUnreadUserNotifications).toHaveBeenCalledWith(
      "customer-one",
    );

    authState.user = { id: "manager-one", role: "manager", status: "active" };
    await request(testApi).get("/api/v1/notifications/unread-count").expect(200);
    expect(mocks.countUnreadUserNotifications).toHaveBeenLastCalledWith(
      "manager-one",
    );

    authState.user = { id: "admin-one", role: "admin", status: "active" };
    await request(testApi).get("/api/v1/notifications/unread-count").expect(200);
    expect(mocks.countUnreadUserNotifications).toHaveBeenLastCalledWith(
      "admin-one",
    );
  });

  it("exposes PATCH read-all and leaves the removed POST contract unhandled", async () => {
    mocks.markAllUserNotificationsRead.mockResolvedValue({ modifiedCount: 2 });

    const response = await request(testApi)
      .patch("/api/v1/notifications/read-all")
      .expect(200);

    expect(response.body.data).toEqual({ modifiedCount: 2 });
    expect(mocks.markAllUserNotificationsRead).toHaveBeenCalledWith(
      "customer-one",
    );

    await request(testApi)
      .post("/api/v1/notifications/read-all")
      .expect(404);
    expect(mocks.markAllUserNotificationsRead).toHaveBeenCalledTimes(1);
  });

  it("marks a notification read only through the user-scoped repository", async () => {
    mocks.markUserNotificationRead.mockResolvedValue({
      id: notificationId,
      isRead: true,
      readAt: "2026-12-19T10:00:00.000Z",
    });

    await request(testApi)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .expect(200);
    expect(mocks.markUserNotificationRead).toHaveBeenCalledWith(
      "customer-one",
      notificationId,
    );

    mocks.markUserNotificationRead.mockResolvedValueOnce(null);
    const notFound = await request(testApi)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .expect(404);
    expect(notFound.body.errors[0].code).toBe("NOTIFICATION_NOT_FOUND");

    await request(testApi)
      .patch("/api/v1/notifications/not-an-id/read")
      .expect(400);
    expect(mocks.markUserNotificationRead).toHaveBeenCalledTimes(2);
  });

  it("deletes only a user-scoped notification and reports missing ownership as not found", async () => {
    mocks.deleteUserNotification.mockResolvedValueOnce({
      id: notificationId,
    });

    const deleted = await request(testApi)
      .delete(`/api/v1/notifications/${notificationId}`)
      .expect(200);

    expect(deleted.body.data).toEqual({
      id: notificationId,
      deleted: true,
    });
    expect(mocks.deleteUserNotification).toHaveBeenCalledWith(
      "customer-one",
      notificationId,
    );

    mocks.deleteUserNotification.mockResolvedValueOnce(null);
    const notFound = await request(testApi)
      .delete(`/api/v1/notifications/${notificationId}`)
      .expect(404);
    expect(notFound.body.errors[0].code).toBe("NOTIFICATION_NOT_FOUND");

    await request(testApi)
      .delete("/api/v1/notifications/not-an-id")
      .expect(400);
    expect(mocks.deleteUserNotification).toHaveBeenCalledTimes(2);
  });
});
