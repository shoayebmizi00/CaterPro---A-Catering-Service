import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";
import { toObjectId } from "../../utils/object-id.js";

function escapedSearch(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function lookupUser(idField, alias, projection) {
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

function paymentBookingLookup() {
  return {
    $lookup: {
      from: "bookings",
      let: {
        bookingId: "$bookingId",
        customerId: "$customerId",
      },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$_id", "$$bookingId"] },
                { $eq: ["$customerId", "$$customerId"] },
              ],
            },
          },
        },
        {
          $project: {
            _id: 1,
            customerId: 1,
            managerId: 1,
            packageSnapshot: 1,
            eventDate: 1,
          },
        },
      ],
      as: "booking",
    },
  };
}

function serializeAdminPayment(payment) {
  const booking = payment.booking?.[0];
  const customer = payment.customer?.[0];
  const manager = payment.manager?.[0];
  return {
    id: String(payment._id),
    transactionId: payment.transactionId,
    bookingId: String(booking?._id ?? payment.bookingId),
    bookingReference: booking?.packageSnapshot?.name
      ? `${booking.packageSnapshot.name} · ${String(booking._id).slice(-8)}`
      : String(payment.bookingId),
    eventDate: booking?.eventDate?.toISOString?.() ?? null,
    customer: customer
      ? {
          id: String(customer._id),
          name: customer.name,
          email: customer.email,
        }
      : null,
    manager: manager
      ? {
          id: String(manager._id),
          name: manager.name,
          businessName: manager.businessProfile?.name ?? null,
        }
      : null,
    amount: payment.amount?.toString?.() ?? String(payment.amount ?? "0"),
    currency: payment.currency,
    provider: payment.provider,
    paymentMethod:
      typeof payment.gatewayResponseMetadata?.paymentMethod === "string"
        ? payment.gatewayResponseMetadata.paymentMethod.slice(0, 60)
        : null,
    paymentStatus: payment.paymentStatus,
    verified: payment.verification?.verified === true,
    createdAt: payment.createdAt?.toISOString?.() ?? null,
    verifiedAt: payment.verifiedAt?.toISOString?.() ?? null,
  };
}

function queryFilter(query) {
  const filter = {};
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }
  return filter;
}

export async function listAdminPayments(query) {
  const pipeline = [
    { $match: queryFilter(query) },
    paymentBookingLookup(),
    { $unwind: "$booking" },
    lookupUser("customerId", "customer", {
      name: 1,
      email: 1,
    }),
    lookupUser("booking.managerId", "manager", {
      name: 1,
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
          { transactionId: expression },
          { "customer.name": expression },
          { "customer.email": expression },
          { "manager.name": expression },
          { "manager.businessProfile.name": expression },
          { "booking.packageSnapshot.name": expression },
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

  const result = await getCollection("payments").aggregate(pipeline).toArray();
  const facet = result[0] ?? {};
  const total = facet.total?.[0]?.count ?? 0;
  return {
    data: (facet.data ?? []).map(serializeAdminPayment),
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

export async function findAdminPaymentById(paymentId) {
  const payment = await getCollection("payments").findOne({
    _id: toObjectId(paymentId, "paymentId"),
  });
  if (!payment) return null;

  const booking = await getCollection("bookings").findOne({
    _id: payment.bookingId,
    customerId: payment.customerId,
  });
  if (!booking) return null;

  const [customer, manager] = await Promise.all([
    getCollection("users").findOne(
      { _id: toBetterAuthMongoId(payment.customerId) },
      { projection: { name: 1, email: 1 } },
    ),
    getCollection("users").findOne(
      { _id: toBetterAuthMongoId(booking.managerId) },
      { projection: { name: 1, businessProfile: 1 } },
    ),
  ]);
  return serializeAdminPayment({
    ...payment,
    booking: [booking],
    customer: customer ? [customer] : [],
    manager: manager ? [manager] : [],
  });
}
