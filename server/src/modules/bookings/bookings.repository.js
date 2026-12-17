import { Decimal128 } from "mongodb";
import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection, getMongoClient } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";
import { toObjectId } from "../../utils/object-id.js";
import { AppError } from "../../utils/app-error.js";

registerCollectionIndexes("bookings", [
  {
    key: { customerId: 1, createdAt: -1, _id: -1 },
    name: "customer_booking_history",
  },
  {
    key: { customerId: 1, bookingStatus: 1, createdAt: -1 },
    name: "customer_booking_status",
  },
  {
    key: { managerId: 1, eventDate: -1 },
    name: "manager_booking_events",
  },
  {
    key: { packageId: 1, createdAt: -1 },
    name: "package_booking_history",
  },
]);

function serializeMoney(value) {
  return value instanceof Decimal128 ? value.toString() : String(value ?? "0");
}

function serializeDate(value) {
  return value instanceof Date ? value.toISOString() : null;
}

function serializeBooking(booking) {
  return {
    id: String(booking._id),
    packageId: String(booking.packageId),
    eventType: booking.eventType,
    eventDate: serializeDate(booking.eventDate),
    eventLocation: booking.eventLocation,
    guestCount: booking.guestCount,
    specialInstructions: booking.specialInstructions ?? "",
    packageSnapshot: booking.packageSnapshot,
    menuSnapshot: booking.menuSnapshot ?? [],
    pricePerPerson: serializeMoney(booking.pricePerPersonSnapshot),
    totalAmount: serializeMoney(booking.totalAmount),
    currency: booking.currency,
    bookingStatus: booking.bookingStatus,
    paymentStatus: booking.paymentStatus,
    eventProgress: booking.eventProgress,
    cancellation: booking.cancellation
      ? {
          reason: booking.cancellation.reason ?? null,
          cancelledAt: serializeDate(booking.cancellation.cancelledAt),
        }
      : null,
    createdAt: serializeDate(booking.createdAt),
    updatedAt: serializeDate(booking.updatedAt),
  };
}

function isTransactionsUnsupported(error) {
  return (
    error?.code === 20 ||
    (error?.codeName === "IllegalOperation" &&
      /transaction/i.test(error?.message ?? ""))
  );
}

export async function withBookingTransaction(operation) {
  const session = getMongoClient().startSession();
  try {
    return await session.withTransaction(
      () => operation(session),
      {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      },
    );
  } catch (error) {
    if (isTransactionsUnsupported(error)) {
      throw new AppError(
        503,
        "BOOKING_TRANSACTIONS_REQUIRED",
        "Booking creation requires MongoDB transactions. Configure a replica set or MongoDB Atlas.",
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function findBookingPackage(packageId, session) {
  const packageDocument = await getCollection("packages").findOne(
    { _id: toObjectId(packageId, "packageId") },
    {
      session,
      projection: {
        managerId: 1,
        categoryId: 1,
        name: 1,
        slug: 1,
        description: 1,
        images: 1,
        pricePerPerson: 1,
        currency: 1,
        minGuestCount: 1,
        maxGuestCount: 1,
        menuItems: 1,
        additionalInformation: 1,
        publicationStatus: 1,
        isActive: 1,
      },
    },
  );
  if (!packageDocument) return null;

  const [category, manager] = await Promise.all([
    getCollection("categories").findOne(
      { _id: packageDocument.categoryId },
      {
        session,
        projection: { name: 1, slug: 1, isActive: 1 },
      },
    ),
    getCollection("users").findOne(
      { _id: toBetterAuthMongoId(packageDocument.managerId) },
      {
        session,
        projection: { role: 1, status: 1 },
      },
    ),
  ]);
  return { packageDocument, category, manager };
}

export async function lockBookablePackage(packageId, session) {
  const updated = await getCollection("packages").findOneAndUpdate(
    {
      _id: toObjectId(packageId, "packageId"),
      publicationStatus: "published",
      isActive: { $ne: false },
    },
    { $inc: { bookingRequestVersion: 1 } },
    {
      session,
      returnDocument: "after",
      projection: { _id: 1 },
    },
  );
  return Boolean(updated);
}

export async function insertBooking(booking, session) {
  const result = await getCollection("bookings").insertOne(booking, {
    session,
  });
  return serializeBooking({ ...booking, _id: result.insertedId });
}

export async function listCustomerBookings(customerId, query) {
  const filter = { customerId };
  if (query.bookingStatus) filter.bookingStatus = query.bookingStatus;

  const bookings = getCollection("bookings");
  const [documents, total] = await Promise.all([
    bookings
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    bookings.countDocuments(filter),
  ]);
  return {
    data: documents.map(serializeBooking),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
      hasNextPage: query.page * query.limit < total,
      hasPreviousPage: query.page > 1,
    },
  };
}

export async function findCustomerBooking(customerId, bookingId) {
  const booking = await getCollection("bookings").findOne({
    _id: toObjectId(bookingId, "id"),
    customerId,
  });
  return booking ? serializeBooking(booking) : null;
}

export async function cancelPendingCustomerBooking(
  customerId,
  bookingId,
  reason,
) {
  const bookings = getCollection("bookings");
  const now = new Date();
  const updated = await bookings.findOneAndUpdate(
    {
      _id: toObjectId(bookingId, "id"),
      customerId,
      bookingStatus: "Pending",
    },
    {
      $set: {
        bookingStatus: "Cancelled",
        cancellation: {
          cancelledByUserId: customerId,
          reason: reason ?? null,
          cancelledAt: now,
        },
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );
  if (updated) {
    return { booking: serializeBooking(updated), cancelled: true };
  }

  const current = await bookings.findOne({
    _id: toObjectId(bookingId, "id"),
    customerId,
  });
  return current
    ? { booking: serializeBooking(current), cancelled: false }
    : null;
}
