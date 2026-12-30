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
    key: { managerId: 1, bookingStatus: 1, createdAt: -1 },
    name: "manager_booking_status",
  },
  {
    key: { managerId: 1, bookingStatus: 1, eventDate: 1, _id: 1 },
    name: "manager_event_workflow",
  },
  {
    key: { packageId: 1, createdAt: -1 },
    name: "package_booking_history",
  },
  {
    key: { createdAt: -1, _id: -1 },
    name: "admin_booking_trends",
  },
]);

function serializeMoney(value) {
  return value instanceof Decimal128 ? value.toString() : String(value ?? "0");
}

function serializeDate(value) {
  return value instanceof Date ? value.toISOString() : null;
}

export function serializeBooking(booking, customer) {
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
    decision: booking.decision
      ? {
          value: booking.decision.value,
          reason: booking.decision.reason ?? null,
          decidedAt: serializeDate(booking.decision.decidedAt),
        }
      : null,
    statusHistory: (booking.statusHistory ?? []).map((entry) => ({
      from: entry.from ?? null,
      to: entry.to,
      actorRole: entry.actorRole,
      reason: entry.reason ?? null,
      changedAt: serializeDate(entry.changedAt),
    })),
    paymentEligibleAt: serializeDate(booking.paymentEligibleAt),
    cancellation: booking.cancellation
      ? {
          reason: booking.cancellation.reason ?? null,
          cancelledByRole: booking.cancellation.cancelledByRole ?? "customer",
          cancelledAt: serializeDate(booking.cancellation.cancelledAt),
        }
      : null,
    issueReport: booking.issueReport
      ? {
          reason: booking.issueReport.reason,
          reportedByRole: booking.issueReport.reportedByRole,
          reportedAt: serializeDate(booking.issueReport.reportedAt),
          status: booking.issueReport.status ?? "Open",
          resolutionNote: booking.issueReport.resolutionNote ?? null,
          resolvedAt: serializeDate(booking.issueReport.resolvedAt),
        }
      : null,
    createdAt: serializeDate(booking.createdAt),
    updatedAt: serializeDate(booking.updatedAt),
    ...(customer !== undefined ? { customer } : {}),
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
        "This booking operation requires MongoDB transactions. Configure a replica set or MongoDB Atlas.",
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
  const search = query.q?.trim();
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter["packageSnapshot.name"] = { $regex: escapedSearch, $options: "i" };
  }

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
  session,
) {
  const bookings = getCollection("bookings");
  const now = new Date();
  const updateOptions = { returnDocument: "after" };
  if (session) updateOptions.session = session;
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
      $push: {
        statusHistory: {
          from: "Pending",
          to: "Cancelled",
          actorRole: "customer",
          changedByUserId: customerId,
          reason: reason ?? null,
          changedAt: now,
        },
      },
    },
    updateOptions,
  );
  if (updated) {
    return {
      booking: serializeBooking(updated),
      cancelled: true,
      managerId: updated.managerId,
    };
  }

  const current = await bookings.findOne(
    {
      _id: toObjectId(bookingId, "id"),
      customerId,
    },
    session ? { session } : undefined,
  );
  return current
    ? {
        booking: serializeBooking(current),
        cancelled: false,
        managerId: current.managerId,
      }
    : null;
}

export async function createBookingIssueReport(
  ownerFilter,
  { reason, reportedByRole, reportedByUserId },
) {
  const bookings = getCollection("bookings");
  const now = new Date();
  const issueReport = {
    reason,
    reportedByRole,
    reportedByUserId,
    reportedAt: now,
    status: "Open",
    resolutionNote: null,
    resolvedAt: null,
    resolvedByUserId: null,
  };
  const updated = await bookings.findOneAndUpdate(
    {
      ...ownerFilter,
      "issueReport.status": { $ne: "Open" },
    },
    {
      $set: {
        issueReport,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );
  if (updated) {
    return { booking: serializeBooking(updated), alreadyOpen: false };
  }

  const existing = await bookings.findOne(ownerFilter);
  if (!existing) return null;
  return {
    booking: serializeBooking(existing),
    alreadyOpen: existing.issueReport?.status === "Open",
  };
}

async function findCustomerDetails(bookings) {
  const userIds = [...new Set(bookings.map((booking) => booking.customerId))];
  if (userIds.length === 0) return new Map();
  const users = await getCollection("users")
    .find(
      { _id: { $in: userIds.map(toBetterAuthMongoId) } },
      { projection: { name: 1, email: 1, phone: 1, image: 1 } },
    )
    .toArray();
  return new Map(
    users.map((user) => [
      String(user._id),
      {
        id: String(user._id),
        name: user.name,
        email: user.email,
        phone: user.phone ?? null,
        image: user.image ?? null,
      },
    ]),
  );
}

function serializeManagerBookings(bookings, customers) {
  return bookings.map((booking) =>
    serializeBooking(booking, customers.get(booking.customerId) ?? null),
  );
}

async function listManagerBookingsByFilter(managerId, query, filter, sort) {
  const managerFilter = { ...filter, managerId };
  const bookings = getCollection("bookings");
  const [documents, total] = await Promise.all([
    bookings
      .find(managerFilter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    bookings.countDocuments(managerFilter),
  ]);
  const customers = await findCustomerDetails(documents);
  return {
    data: serializeManagerBookings(documents, customers),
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

export async function listManagerBookings(managerId, query) {
  const filter = {};
  if (query.bookingStatus) filter.bookingStatus = query.bookingStatus;
  const search = query.q?.trim();
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const expression = { $regex: escapedSearch, $options: "i" };
    filter.$or = [
      { "packageSnapshot.name": expression },
      { eventType: expression },
      { "eventLocation.city": expression },
    ];
  }
  return listManagerBookingsByFilter(managerId, query, filter, {
    createdAt: -1,
    _id: -1,
  });
}

export async function listManagerEvents(managerId, query) {
  const eventStatuses = ["Confirmed", "Preparation", "In Progress", "Completed"];
  const filter = {
    bookingStatus: query.bookingStatus ?? { $in: eventStatuses },
  };
  return listManagerBookingsByFilter(managerId, query, filter, {
    eventDate: 1,
    _id: 1,
  });
}

export async function findManagerBooking(managerId, bookingId) {
  const booking = await getCollection("bookings").findOne({
    _id: toObjectId(bookingId, "id"),
    managerId,
  });
  if (!booking) return null;
  const customers = await findCustomerDetails([booking]);
  return serializeBooking(booking, customers.get(booking.customerId) ?? null);
}

export async function findManagerBookingForUpdate(
  managerId,
  bookingId,
  session,
) {
  return getCollection("bookings").findOne(
    {
      _id: toObjectId(bookingId, "id"),
      managerId,
    },
    { session },
  );
}

export async function transitionPendingManagerBooking(
  managerId,
  bookingId,
  { decision, reason, now },
  session,
) {
  const accepted = decision === "accept";
  const nextStatus = accepted ? "Confirmed" : "Rejected";
  const eventTimestamp = accepted
    ? { "eventProgress.confirmedAt": now }
    : { "eventProgress.rejectedAt": now };
  return getCollection("bookings").findOneAndUpdate(
    {
      _id: toObjectId(bookingId, "id"),
      managerId,
      bookingStatus: "Pending",
    },
    {
      $set: {
        bookingStatus: nextStatus,
        decision: {
          value: decision,
          reason: reason ?? null,
          decidedByUserId: managerId,
          decidedAt: now,
        },
        ...eventTimestamp,
        updatedAt: now,
      },
      $push: {
        statusHistory: {
          from: "Pending",
          to: nextStatus,
          actorRole: "manager",
          changedByUserId: managerId,
          reason: reason ?? null,
          changedAt: now,
        },
      },
    },
    { session, returnDocument: "after" },
  );
}

export async function transitionManagerBookingEvent(
  managerId,
  bookingId,
  { from, to, now },
  session,
) {
  const progressField = {
    Preparation: "preparationAt",
    "In Progress": "inProgressAt",
    Completed: "completedAt",
  }[to];
  return getCollection("bookings").findOneAndUpdate(
    {
      _id: toObjectId(bookingId, "id"),
      managerId,
      bookingStatus: from,
    },
    {
      $set: {
        bookingStatus: to,
        [`eventProgress.${progressField}`]: now,
        ...(to === "Completed" ? { paymentEligibleAt: now } : {}),
        updatedAt: now,
      },
      $push: {
        statusHistory: {
          from,
          to,
          actorRole: "manager",
          changedByUserId: managerId,
          reason: null,
          changedAt: now,
        },
      },
    },
    { session, returnDocument: "after" },
  );
}
