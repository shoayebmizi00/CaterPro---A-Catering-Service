import express from "express";
import request from "supertest";
import { Decimal128 } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cancelPendingCustomerBooking: vi.fn(),
  createNotificationEvent: vi.fn(),
  findBookingPackage: vi.fn(),
  findCustomerBooking: vi.fn(),
  findManagerBooking: vi.fn(),
  findManagerBookingForUpdate: vi.fn(),
  insertBooking: vi.fn(),
  listManagerBookings: vi.fn(),
  listManagerEvents: vi.fn(),
  listCustomerBookings: vi.fn(),
  lockBookablePackage: vi.fn(),
  serializeBooking: vi.fn((booking) => booking),
  transitionManagerBookingEvent: vi.fn(),
  transitionPendingManagerBooking: vi.fn(),
  withBookingTransaction: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: {
    id: "66f000000000000000000002",
    role: "customer",
  },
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
  cancelCustomerBooking,
  createCustomerBooking,
  getCustomerBooking,
} = await import("../src/modules/bookings/bookings.service.js");
const { apiRouter } = await import("../src/routes/index.js");
const { errorHandler } = await import("../src/middlewares/error-handler.js");

const testApi = express();
testApi.use(express.json());
testApi.use("/api/v1", apiRouter);
testApi.use(errorHandler);

const futureEventDate = () =>
  new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

const validInput = () => ({
  packageId: "66f000000000000000000001",
  eventType: "Wedding reception",
  eventDate: futureEventDate(),
  eventLocation: {
    venueName: "Garden Hall",
    addressLine: "12 Green Road",
    city: "Dhaka",
    postalCode: "1205",
    country: "Bangladesh",
  },
  guestCount: 40,
  specialInstructions: "Please label vegetarian dishes.",
});

const packageContext = () => ({
  packageDocument: {
    _id: "66f000000000000000000001",
    managerId: "66f000000000000000000003",
    name: "Garden Feast",
    slug: "garden-feast",
    description: "Seasonal dishes for private events.",
    images: [
      {
        url: "https://images.example.test/garden.jpg",
        publicId: "caterpro/garden",
        width: 1200,
        height: 800,
        sortOrder: 0,
      },
    ],
    pricePerPerson: Decimal128.fromString("1250.00"),
    currency: "BDT",
    minGuestCount: 20,
    maxGuestCount: 100,
    menuItems: [
      {
        name: "Garden salad",
        description: "Fresh seasonal vegetables.",
        category: "Appetizer",
        image: {
          url: "https://images.example.test/salad.jpg",
          publicId: "caterpro/salad",
          width: 500,
          height: 400,
        },
        sortOrder: 0,
      },
    ],
    publicationStatus: "published",
    isActive: true,
  },
  category: { name: "Wedding", isActive: true },
  manager: { role: "manager", status: "active" },
});

describe("customer bookings", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    authState.user = {
      id: "66f000000000000000000002",
      role: "customer",
    };
    mocks.withBookingTransaction.mockImplementation((operation) =>
      operation({ transaction: true }),
    );
    mocks.findBookingPackage.mockResolvedValue(packageContext());
    mocks.lockBookablePackage.mockResolvedValue(true);
    mocks.insertBooking.mockImplementation(async (booking) => ({
      id: "66f000000000000000000004",
      ...booking,
    }));
  });

  it("calculates the authoritative total and snapshots the package and menu", async () => {
    const booking = await createCustomerBooking(
      authState.user.id,
      validInput(),
    );
    const inserted = mocks.insertBooking.mock.calls[0][0];

    expect(booking.id).toBe("66f000000000000000000004");
    expect(inserted.customerId).toBe(authState.user.id);
    expect(inserted.managerId).toBe("66f000000000000000000003");
    expect(inserted.pricePerPersonSnapshot.toString()).toBe("1250.00");
    expect(inserted.totalAmount.toString()).toBe("50000.00");
    expect(inserted.bookingStatus).toBe("Pending");
    expect(inserted.paymentStatus).toBe("Unpaid");
    expect(inserted.packageSnapshot.name).toBe("Garden Feast");
    expect(inserted.menuSnapshot[0].name).toBe("Garden salad");
    expect(mocks.lockBookablePackage).toHaveBeenCalledWith(
      validInput().packageId,
      { transaction: true },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledTimes(3);
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: authState.user.id,
        type: "BOOKING_SUBMITTED",
        bookingId: "66f000000000000000000004",
      }),
      { transaction: true },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "66f000000000000000000003",
        type: "BOOKING_REQUEST_RECEIVED",
        bookingId: "66f000000000000000000004",
      }),
      { transaction: true },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientRole: "admin",
        type: "BOOKING_REQUEST_RECEIVED",
        bookingId: "66f000000000000000000004",
      }),
      { transaction: true },
    );
  });

  it("rejects past event dates and guest counts below the package minimum", async () => {
    const pastInput = {
      ...validInput(),
      eventDate: new Date(Date.now() - 60_000).toISOString(),
    };
    await expect(
      createCustomerBooking(authState.user.id, pastInput),
    ).rejects.toMatchObject({ code: "INVALID_EVENT_DATE", statusCode: 400 });
    expect(mocks.withBookingTransaction).not.toHaveBeenCalled();

    await expect(
      createCustomerBooking(authState.user.id, {
        ...validInput(),
        guestCount: 19,
      }),
    ).rejects.toMatchObject({
      code: "GUEST_COUNT_OUT_OF_RANGE",
      statusCode: 422,
    });
    expect(mocks.insertBooking).not.toHaveBeenCalled();
  });

  it("rejects unpublished packages and inactive managers", async () => {
    const unpublished = packageContext();
    unpublished.packageDocument.publicationStatus = "draft";
    mocks.findBookingPackage.mockResolvedValueOnce(unpublished);
    await expect(
      createCustomerBooking(authState.user.id, validInput()),
    ).rejects.toMatchObject({ code: "PACKAGE_NOT_BOOKABLE" });

    const inactiveManager = packageContext();
    inactiveManager.manager.status = "inactive";
    mocks.findBookingPackage.mockResolvedValueOnce(inactiveManager);
    await expect(
      createCustomerBooking(authState.user.id, validInput()),
    ).rejects.toMatchObject({ code: "MANAGER_INACTIVE" });
    expect(mocks.insertBooking).not.toHaveBeenCalled();
  });

  it("rejects totals above the safe BDT minor-unit limit", async () => {
    const oversizedPackage = packageContext();
    oversizedPackage.packageDocument.pricePerPerson =
      Decimal128.fromString("999999999.99");
    oversizedPackage.packageDocument.maxGuestCount = 100000;
    mocks.findBookingPackage.mockResolvedValue(oversizedPackage);

    await expect(
      createCustomerBooking(authState.user.id, {
        ...validInput(),
        guestCount: 100000,
      }),
    ).rejects.toMatchObject({
      code: "BOOKING_AMOUNT_OUT_OF_RANGE",
      statusCode: 422,
    });
    expect(mocks.insertBooking).not.toHaveBeenCalled();
  });

  it("hides another customer's booking and only cancels Pending bookings", async () => {
    mocks.findCustomerBooking.mockResolvedValue(null);
    await expect(
      getCustomerBooking(authState.user.id, "66f000000000000000000009"),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND", statusCode: 404 });

    mocks.cancelPendingCustomerBooking.mockResolvedValueOnce({
      cancelled: true,
      booking: { id: "66f000000000000000000004", bookingStatus: "Cancelled" },
    });
    await expect(
      cancelCustomerBooking(
        authState.user.id,
        "66f000000000000000000004",
        undefined,
      ),
    ).resolves.toMatchObject({ bookingStatus: "Cancelled" });

    mocks.cancelPendingCustomerBooking.mockResolvedValueOnce({
      cancelled: false,
      booking: { id: "66f000000000000000000004", bookingStatus: "Confirmed" },
    });
    await expect(
      cancelCustomerBooking(
        authState.user.id,
        "66f000000000000000000004",
        undefined,
      ),
    ).rejects.toMatchObject({
      code: "BOOKING_NOT_CANCELLABLE",
      statusCode: 409,
    });
  });

  it("notifies the customer, manager, and admins when a Pending booking is cancelled", async () => {
    mocks.cancelPendingCustomerBooking.mockResolvedValue({
      cancelled: true,
      managerId: "66f000000000000000000003",
      booking: {
        id: "66f000000000000000000004",
        bookingStatus: "Cancelled",
        packageSnapshot: { name: "Garden Feast" },
        managerId: "66f000000000000000000003",
      },
    });

    await expect(
      cancelCustomerBooking(
        authState.user.id,
        "66f000000000000000000004",
        "Plans changed.",
      ),
    ).resolves.toMatchObject({ bookingStatus: "Cancelled" });

    expect(mocks.cancelPendingCustomerBooking).toHaveBeenCalledWith(
      authState.user.id,
      "66f000000000000000000004",
      "Plans changed.",
      { transaction: true },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledTimes(3);
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: authState.user.id,
        type: "BOOKING_CANCELLED",
        bookingId: "66f000000000000000000004",
      }),
      { transaction: true },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "66f000000000000000000003",
        type: "BOOKING_CANCELLED",
        bookingId: "66f000000000000000000004",
      }),
      { transaction: true },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientRole: "admin",
        type: "BOOKING_CANCELLED",
        bookingId: "66f000000000000000000004",
      }),
      { transaction: true },
    );
  });

  it("requires the Customer role and rejects client-supplied financial fields", async () => {
    authState.user.role = "manager";
    await request(testApi)
      .post("/api/v1/bookings")
      .send(validInput())
      .expect(403);

    authState.user.role = "customer";
    await request(testApi)
      .post("/api/v1/bookings")
      .send({ ...validInput(), totalAmount: 1 })
      .expect(400);

    expect(mocks.withBookingTransaction).not.toHaveBeenCalled();
  });

  it("submits a booking through the Customer API and returns its server total", async () => {
    mocks.insertBooking.mockResolvedValue({
      id: "66f000000000000000000004",
      packageSnapshot: { name: "Garden Feast" },
      menuSnapshot: [],
      pricePerPerson: "1250.00",
      totalAmount: "50000.00",
      bookingStatus: "Pending",
      paymentStatus: "Unpaid",
    });

    const response = await request(testApi)
      .post("/api/v1/bookings")
      .send(validInput())
      .expect(201);

    expect(response.body.data.totalAmount).toBe("50000.00");
    expect(response.body.data.bookingStatus).toBe("Pending");
    expect(mocks.insertBooking.mock.calls[0][0].totalAmount.toString()).toBe(
      "50000.00",
    );
  });

  it("lists only the authenticated Customer's bookings", async () => {
    mocks.listCustomerBookings.mockResolvedValue({
      data: [{ id: "66f000000000000000000004" }],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const response = await request(testApi)
      .get("/api/v1/bookings/my?bookingStatus=Pending&page=1&limit=10")
      .expect(200);

    expect(mocks.listCustomerBookings).toHaveBeenCalledWith(
      authState.user.id,
      { page: 1, limit: 10, q: "", bookingStatus: "Pending" },
    );
    expect(response.body.data).toHaveLength(1);
  });

  it("exposes the Pending-only cancellation endpoint", async () => {
    mocks.cancelPendingCustomerBooking.mockResolvedValue({
      cancelled: true,
      booking: {
        id: "66f000000000000000000004",
        bookingStatus: "Cancelled",
      },
    });

    const response = await request(testApi)
      .patch("/api/v1/bookings/66f000000000000000000004/cancel")
      .send({})
      .expect(200);

    expect(response.body.data.bookingStatus).toBe("Cancelled");
    expect(mocks.cancelPendingCustomerBooking).toHaveBeenCalledWith(
      authState.user.id,
      "66f000000000000000000004",
      undefined,
      { transaction: true },
    );
  });

  it("rejects invalid IDs before querying booking storage", async () => {
    await request(testApi).get("/api/v1/bookings/not-an-id").expect(400);
    expect(mocks.findCustomerBooking).not.toHaveBeenCalled();
  });
});
