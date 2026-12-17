import { ObjectId } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  collection: {
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
  endSession: vi.fn(),
  startSession: vi.fn(),
  withTransaction: vi.fn(),
}));

vi.mock("../src/database/indexes.js", () => ({
  registerCollectionIndexes: vi.fn(),
}));
vi.mock("../src/database/connection.js", () => ({
  getCollection: () => mocks.collection,
  getMongoClient: () => ({ startSession: mocks.startSession }),
}));

const {
  cancelPendingCustomerBooking,
  findManagerBooking,
  findCustomerBooking,
  findManagerBookingForUpdate,
  lockBookablePackage,
  transitionManagerBookingEvent,
  transitionPendingManagerBooking,
  withBookingTransaction,
} = await import("../src/modules/bookings/bookings.repository.js");

const customerId = "66f000000000000000000002";
const bookingId = "66f000000000000000000004";

describe("booking repository ownership and transitions", () => {
  beforeEach(() => {
    for (const mock of [
      mocks.collection.findOne,
      mocks.collection.findOneAndUpdate,
      mocks.endSession,
      mocks.startSession,
      mocks.withTransaction,
    ]) {
      mock.mockReset();
    }
    mocks.collection.findOne.mockResolvedValue(null);
    mocks.collection.findOneAndUpdate.mockResolvedValue(null);
    mocks.endSession.mockResolvedValue(undefined);
  });

  it("scopes booking reads to both booking ID and authenticated customer", async () => {
    await findCustomerBooking(customerId, bookingId);
    const filter = mocks.collection.findOne.mock.calls[0][0];

    expect(filter._id).toBeInstanceOf(ObjectId);
    expect(filter.customerId).toBe(customerId);
  });

  it("writes a package version in the booking transaction to serialize archival", async () => {
    mocks.collection.findOneAndUpdate.mockResolvedValue({
      _id: new ObjectId("66f000000000000000000001"),
    });
    const session = {};

    await expect(
      lockBookablePackage("66f000000000000000000001", session),
    ).resolves.toBe(true);

    const [filter, update, options] =
      mocks.collection.findOneAndUpdate.mock.calls[0];
    expect(filter.publicationStatus).toBe("published");
    expect(filter.isActive).toEqual({ $ne: false });
    expect(update).toEqual({ $inc: { bookingRequestVersion: 1 } });
    expect(options.session).toBe(session);
  });

  it("scopes manager booking reads to the assigned manager", async () => {
    const session = {};
    await findManagerBookingForUpdate("manager-one", bookingId, session);
    const [filter, options] = mocks.collection.findOne.mock.calls[0];

    expect(filter.managerId).toBe("manager-one");
    expect(filter._id).toBeInstanceOf(ObjectId);
    expect(options.session).toBe(session);
  });

  it("uses the authenticated manager in booking detail queries", async () => {
    await findManagerBooking("manager-two", bookingId);
    const filter = mocks.collection.findOne.mock.calls[0][0];

    expect(filter.managerId).toBe("manager-two");
    expect(filter._id).toBeInstanceOf(ObjectId);
  });

  it("atomically decides only Pending bookings without changing the amount", async () => {
    const now = new Date();
    const session = {};
    mocks.collection.findOneAndUpdate.mockResolvedValue({});

    await transitionPendingManagerBooking(
      "manager-one",
      bookingId,
      { decision: "accept", now },
      session,
    );

    const [filter, update, options] =
      mocks.collection.findOneAndUpdate.mock.calls[0];
    expect(filter).toMatchObject({
      managerId: "manager-one",
      bookingStatus: "Pending",
    });
    expect(filter._id).toBeInstanceOf(ObjectId);
    expect(update.$set.bookingStatus).toBe("Confirmed");
    expect(update.$set.decision.decidedByUserId).toBe("manager-one");
    expect(update.$push.statusHistory.to).toBe("Confirmed");
    expect(update.$set).not.toHaveProperty("totalAmount");
    expect(update.$set).not.toHaveProperty("pricePerPersonSnapshot");
    expect(update.$set).not.toHaveProperty("paymentStatus");
    expect(options.session).toBe(session);
  });

  it("makes Completed eligible for payment without marking it Paid", async () => {
    const now = new Date();
    const session = {};
    mocks.collection.findOneAndUpdate.mockResolvedValue({});

    await transitionManagerBookingEvent(
      "manager-one",
      bookingId,
      { from: "In Progress", to: "Completed", now },
      session,
    );

    const [filter, update, options] =
      mocks.collection.findOneAndUpdate.mock.calls[0];
    expect(filter).toMatchObject({
      managerId: "manager-one",
      bookingStatus: "In Progress",
    });
    expect(update.$set.bookingStatus).toBe("Completed");
    expect(update.$set["eventProgress.completedAt"]).toBe(now);
    expect(update.$set.paymentEligibleAt).toBe(now);
    expect(update.$set).not.toHaveProperty("paymentStatus");
    expect(update.$push.statusHistory.to).toBe("Completed");
    expect(options.session).toBe(session);
  });

  it("atomically cancels only Pending bookings without changing snapshots", async () => {
    const document = {
      _id: new ObjectId(bookingId),
      packageId: new ObjectId("66f000000000000000000001"),
      customerId,
      eventDate: new Date("2030-01-01T10:00:00.000Z"),
      createdAt: new Date("2029-01-01T10:00:00.000Z"),
      updatedAt: new Date("2029-01-01T10:00:00.000Z"),
      packageSnapshot: { name: "Garden Feast" },
      menuSnapshot: [],
      pricePerPersonSnapshot: { toString: () => "100.00" },
      totalAmount: { toString: () => "2000.00" },
      currency: "BDT",
      bookingStatus: "Cancelled",
      paymentStatus: "Unpaid",
      eventProgress: {},
    };
    mocks.collection.findOneAndUpdate.mockResolvedValue(document);

    const result = await cancelPendingCustomerBooking(
      customerId,
      bookingId,
      "Plans changed.",
    );
    const [filter, update] = mocks.collection.findOneAndUpdate.mock.calls[0];

    expect(filter).toMatchObject({
      customerId,
      bookingStatus: "Pending",
    });
    expect(filter._id).toBeInstanceOf(ObjectId);
    expect(update.$set.bookingStatus).toBe("Cancelled");
    expect(update.$set.cancellation.reason).toBe("Plans changed.");
    expect(update.$set).not.toHaveProperty("packageSnapshot");
    expect(update.$set).not.toHaveProperty("menuSnapshot");
    expect(result.cancelled).toBe(true);
  });

  it("returns a clear error if MongoDB does not support transactions", async () => {
    const session = {
      endSession: mocks.endSession,
      withTransaction: mocks.withTransaction,
    };
    mocks.startSession.mockReturnValue(session);
    mocks.withTransaction.mockRejectedValue({
      code: 20,
      message: "Transactions are not supported.",
    });

    await expect(withBookingTransaction(vi.fn())).rejects.toMatchObject({
      code: "BOOKING_TRANSACTIONS_REQUIRED",
      statusCode: 503,
    });
    expect(mocks.endSession).toHaveBeenCalledOnce();
  });
});
