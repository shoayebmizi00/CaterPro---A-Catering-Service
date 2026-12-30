import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";
import { toObjectId } from "../../utils/object-id.js";
import { serializeBooking } from "./bookings.repository.js";

function escapedSearch(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function userLookup(idField, alias, projection) {
  return {
    $lookup: {
      from: "users",
      let: { lookupId: `$${idField}` },
      pipeline: [
        {
          $match: {
            $expr: {
              $eq: [{ $toString: "$_id" }, "$$lookupId"],
            },
          },
        },
        { $project: projection },
        { $limit: 1 },
      ],
      as: alias,
    },
  };
}

function serializeAdminBooking(booking) {
  const customerDocument = booking.customer?.[0];
  const managerDocument = booking.manager?.[0];
  const customer = customerDocument
    ? {
        id: String(customerDocument._id),
        name: customerDocument.name,
        email: customerDocument.email,
        phone: customerDocument.phone ?? null,
        image: customerDocument.image ?? null,
      }
    : null;
  return {
    ...serializeBooking(booking, customer),
    manager: managerDocument
      ? {
          id: String(managerDocument._id),
          name: managerDocument.name,
          email: managerDocument.email,
          status: managerDocument.status ?? "active",
          businessName: managerDocument.businessProfile?.name ?? null,
        }
      : null,
  };
}

function managerLookup(managerId) {
  return getCollection("users").findOne(
    { _id: toBetterAuthMongoId(managerId) },
    {
      projection: {
        name: 1,
        email: 1,
        status: 1,
        "businessProfile.name": 1,
      },
    },
  );
}

export async function listAdminBookings(query) {
  const filter = {};
  if (query.managerId) filter.managerId = query.managerId;
  if (query.bookingStatus) filter.bookingStatus = query.bookingStatus;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.issueStatus) filter["issueReport.status"] = query.issueStatus;
  if (query.eventDateFrom || query.eventDateTo) {
    filter.eventDate = {};
    if (query.eventDateFrom) {
      filter.eventDate.$gte = new Date(query.eventDateFrom);
    }
    if (query.eventDateTo) {
      filter.eventDate.$lte = new Date(query.eventDateTo);
    }
  }

  const pipeline = [
    { $match: filter },
    userLookup("customerId", "customer", {
      name: 1,
      email: 1,
      phone: 1,
      image: 1,
    }),
    userLookup("managerId", "manager", {
      name: 1,
      email: 1,
      status: 1,
      businessProfile: 1,
    }),
  ];
  if (query.q) {
    const expression = {
      $regex: escapedSearch(query.q),
      $options: "i",
    };
    pipeline.push({
      $match: {
        $or: [
          { "customer.name": expression },
          { "customer.email": expression },
          { "manager.name": expression },
          { "manager.email": expression },
          { "packageSnapshot.name": expression },
          { eventType: expression },
          { "eventLocation.city": expression },
        ],
      },
    });
  }
  pipeline.push({
    $facet: {
      data: [
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: (query.page - 1) * query.limit },
        { $limit: query.limit },
      ],
      total: [{ $count: "count" }],
    },
  });

  const result = await getCollection("bookings").aggregate(pipeline).toArray();
  const facet = result[0] ?? {};
  const total = facet.total?.[0]?.count ?? 0;
  return {
    data: (facet.data ?? []).map(serializeAdminBooking),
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

export async function findAdminBookingById(bookingId) {
  const booking = await getCollection("bookings").findOne({
    _id: toObjectId(bookingId, "id"),
  });
  if (!booking) return null;

  const [customer, manager, payments] = await Promise.all([
    getCollection("users").findOne(
      { _id: toBetterAuthMongoId(booking.customerId) },
      { projection: { name: 1, email: 1, phone: 1, image: 1 } },
    ),
    managerLookup(booking.managerId),
    getCollection("payments")
      .find(
        {
          bookingId: booking._id,
          customerId: booking.customerId,
        },
        {
          projection: {
            transactionId: 1,
            amount: 1,
            currency: 1,
            provider: 1,
            paymentStatus: 1,
            createdAt: 1,
            verifiedAt: 1,
          },
        },
      )
      .sort({ createdAt: -1, _id: -1 })
      .toArray(),
  ]);
  return {
    ...serializeBooking(booking, customer
      ? {
          id: String(customer._id),
          name: customer.name,
          email: customer.email,
          phone: customer.phone ?? null,
          image: customer.image ?? null,
        }
      : null),
    manager: manager
      ? {
          id: String(manager._id),
          name: manager.name,
          email: manager.email,
          status: manager.status ?? "active",
          businessName: manager.businessProfile?.name ?? null,
        }
      : null,
    payments: payments.map((payment) => ({
      id: String(payment._id),
      transactionId: payment.transactionId,
      amount: payment.amount?.toString?.() ?? String(payment.amount ?? "0"),
      currency: payment.currency,
      provider: payment.provider,
      paymentStatus: payment.paymentStatus,
      createdAt: payment.createdAt?.toISOString?.() ?? null,
      verifiedAt: payment.verifiedAt?.toISOString?.() ?? null,
    })),
  };
}

export async function resolveBookingIssue(
  bookingId,
  { status, resolutionNote, resolvedByUserId },
) {
  const now = new Date();
  return getCollection("bookings").findOneAndUpdate(
    {
      _id: toObjectId(bookingId, "id"),
      "issueReport.status": "Open",
    },
    {
      $set: {
        "issueReport.status": status,
        "issueReport.resolutionNote": resolutionNote,
        "issueReport.resolvedAt": now,
        "issueReport.resolvedByUserId": resolvedByUserId,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );
}

export async function cancelBookingByAdmin(
  bookingId,
  previousStatus,
  actorId,
  reason,
) {
  const now = new Date();
  return getCollection("bookings").findOneAndUpdate(
    {
      _id: toObjectId(bookingId, "id"),
      bookingStatus: previousStatus,
      paymentStatus: { $ne: "Paid" },
    },
    {
      $set: {
        bookingStatus: "Cancelled",
        cancellation: {
          cancelledByUserId: actorId,
          cancelledByRole: "admin",
          reason,
          cancelledAt: now,
        },
        updatedAt: now,
      },
      $push: {
        statusHistory: {
          from: previousStatus,
          to: "Cancelled",
          actorRole: "admin",
          changedByUserId: actorId,
          reason,
          changedAt: now,
        },
      },
    },
    { returnDocument: "after" },
  );
}
