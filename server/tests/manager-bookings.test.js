import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createNotificationEvent: vi.fn(),
  findManagerBooking: vi.fn(),
  findManagerBookingForUpdate: vi.fn(),
  listManagerBookings: vi.fn(),
  listManagerEvents: vi.fn(),
  serializeBooking: vi.fn((booking) => booking),
  transitionManagerBookingEvent: vi.fn(),
  transitionPendingManagerBooking: vi.fn(),
  withBookingTransaction: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: { id: "manager-one", role: "manager" },
}));

vi.mock("../src/modules/bookings/bookings.repository.js", () => mocks);
vi.mock("../src/services/notifications.js", () => ({
  createNotificationEvent: mocks.createNotificationEvent,
}));
vi.mock("../src/middlewares/authentication.js", () => ({
  requireAuth: (request, response, next) => {
    request.authenticatedUser = authState.user;
    next();
  },
}));

const {
  decideManagerBooking,
  getManagerBooking,
  progressManagerBooking,
} = await import("../src/modules/bookings/bookings.service.js");
const { apiRouter } = await import("../src/routes/index.js");
const { errorHandler } = await import("../src/middlewares/error-handler.js");

const testApi = express();
testApi.use(express.json());
testApi.use("/api/v1", apiRouter);
testApi.use(errorHandler);

const bookingId = "66f000000000000000000201";

function pendingBooking() {
  return {
    _id: bookingId,
    customerId: "customer-one",
    managerId: "manager-one",
    packageSnapshot: { name: "Garden Feast" },
    bookingStatus: "Pending",
    paymentStatus: "Unpaid",
    eventProgress: {
      confirmedAt: null,
      preparationAt: null,
      inProgressAt: null,
      completedAt: null,
      rejectedAt: null,
    },
  };
}

describe("manager booking decisions and event workflow", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    authState.user = { id: "manager-one", role: "manager" };
    mocks.serializeBooking.mockImplementation((booking) => booking);
    mocks.withBookingTransaction.mockImplementation((operation) =>
      operation({ session: "workflow-session" }),
    );
    mocks.findManagerBookingForUpdate.mockResolvedValue(pendingBooking());
  });

  it("accepts a Pending request, records audit data, and notifies its Customer", async () => {
    const accepted = {
      ...pendingBooking(),
      bookingStatus: "Confirmed",
      decision: { value: "accept" },
    };
    mocks.transitionPendingManagerBooking.mockResolvedValue(accepted);

    await expect(
      decideManagerBooking("manager-one", bookingId, { decision: "accept" }),
    ).resolves.toMatchObject({ bookingStatus: "Confirmed" });

    expect(mocks.transitionPendingManagerBooking).toHaveBeenCalledWith(
      "manager-one",
      bookingId,
      expect.objectContaining({ decision: "accept" }),
      { session: "workflow-session" },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "customer-one",
        type: "BOOKING_ACCEPTED",
        bookingId,
      }),
      { session: "workflow-session" },
    );
  });

  it("rejects a Pending request with its reason and notifies its Customer", async () => {
    mocks.transitionPendingManagerBooking.mockResolvedValue({
      ...pendingBooking(),
      bookingStatus: "Rejected",
      decision: { value: "reject", reason: "Unable to provide the menu." },
    });

    await expect(
      decideManagerBooking("manager-one", bookingId, {
        decision: "reject",
        reason: "Unable to provide the menu.",
      }),
    ).resolves.toMatchObject({ bookingStatus: "Rejected" });

    expect(mocks.transitionPendingManagerBooking).toHaveBeenCalledWith(
      "manager-one",
      bookingId,
      expect.objectContaining({
        decision: "reject",
        reason: "Unable to provide the menu.",
      }),
      { session: "workflow-session" },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: "BOOKING_REJECTED" }),
      { session: "workflow-session" },
    );
  });

  it("rejects processed decisions and hides cross-manager bookings", async () => {
    mocks.findManagerBookingForUpdate.mockResolvedValueOnce({
      ...pendingBooking(),
      bookingStatus: "Completed",
    });
    await expect(
      decideManagerBooking("manager-one", bookingId, { decision: "reject" }),
    ).rejects.toMatchObject({
      code: "INVALID_BOOKING_TRANSITION",
      statusCode: 409,
    });

    mocks.findManagerBookingForUpdate.mockResolvedValueOnce(null);
    await expect(
      getManagerBooking("manager-two", bookingId),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND", statusCode: 404 });
    expect(mocks.withBookingTransaction).not.toHaveBeenCalled();
  });

  it.each([
    ["Confirmed", "Preparation", "EVENT_PREPARATION"],
    ["Preparation", "In Progress", "EVENT_IN_PROGRESS"],
    ["In Progress", "Completed", "EVENT_COMPLETED"],
  ])("advances %s to %s and notifies the Customer", async (from, to, type) => {
    mocks.findManagerBookingForUpdate.mockResolvedValueOnce({
      ...pendingBooking(),
      bookingStatus: from,
    });
    const completed = {
      ...pendingBooking(),
      bookingStatus: to,
      paymentStatus: "Unpaid",
      ...(to === "Completed" ? { paymentEligibleAt: new Date() } : {}),
    };
    mocks.transitionManagerBookingEvent.mockResolvedValue(completed);

    const result = await progressManagerBooking(
      "manager-one",
      bookingId,
      to,
    );

    expect(result.bookingStatus).toBe(to);
    expect(result.paymentStatus).toBe("Unpaid");
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type }),
      { session: "workflow-session" },
    );
  });

  it.each([
    ["Confirmed", "In Progress"],
    ["In Progress", "Preparation"],
    ["Completed", "Preparation"],
    ["Rejected", "Preparation"],
    ["Cancelled", "In Progress"],
  ])("rejects invalid event transition %s to %s", async (from, to) => {
    mocks.findManagerBookingForUpdate.mockResolvedValueOnce({
      ...pendingBooking(),
      bookingStatus: from,
    });

    await expect(
      progressManagerBooking("manager-one", bookingId, to),
    ).rejects.toMatchObject({
      code: "INVALID_EVENT_TRANSITION",
      statusCode: 409,
    });
    expect(mocks.transitionManagerBookingEvent).not.toHaveBeenCalled();
  });

  it("requires the Manager role on manager and event endpoints", async () => {
    authState.user.role = "customer";

    await request(testApi).get("/api/v1/manager/bookings").expect(403);
    await request(testApi).get("/api/v1/manager/events").expect(403);
    await request(testApi)
      .patch(`/api/v1/bookings/${bookingId}/status`)
      .send({ status: "Preparation" })
      .expect(403);
  });

  it("serves manager booking and event lists through their scoped routes", async () => {
    mocks.listManagerBookings.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    mocks.listManagerEvents.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });

    await request(testApi).get("/api/v1/manager/bookings").expect(200);
    await request(testApi).get("/api/v1/manager/events").expect(200);

    expect(mocks.listManagerBookings).toHaveBeenCalledWith(
      "manager-one",
      { page: 1, limit: 20 },
    );
    expect(mocks.listManagerEvents).toHaveBeenCalledWith(
      "manager-one",
      { page: 1, limit: 20 },
    );
  });

  it("routes accept and event-progress changes to the transactional workflow", async () => {
    mocks.transitionPendingManagerBooking.mockResolvedValue({
      ...pendingBooking(),
      bookingStatus: "Confirmed",
    });
    await request(testApi)
      .patch(`/api/v1/manager/bookings/${bookingId}/decision`)
      .send({ decision: "accept" })
      .expect(200);

    mocks.findManagerBookingForUpdate.mockResolvedValueOnce({
      ...pendingBooking(),
      bookingStatus: "Confirmed",
    });
    mocks.transitionManagerBookingEvent.mockResolvedValue({
      ...pendingBooking(),
      bookingStatus: "Preparation",
    });
    await request(testApi)
      .patch(`/api/v1/bookings/${bookingId}/status`)
      .send({ status: "Preparation" })
      .expect(200);

    expect(mocks.createNotificationEvent).toHaveBeenCalledTimes(2);
    expect(mocks.createNotificationEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "EVENT_PREPARATION" }),
      { session: "workflow-session" },
    );
  });
});
