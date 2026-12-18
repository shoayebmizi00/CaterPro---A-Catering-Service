import { getCollection } from "../../database/connection.js";

function safePaymentMethod(value) {
  if (typeof value !== "string") return null;
  return value.trim().slice(0, 60) || null;
}

function serializeManagerPayment(payment) {
  const booking = payment.booking;
  return {
    id: String(payment._id),
    transactionId: payment.transactionId,
    bookingId: String(booking._id),
    bookingReference: `${booking.packageSnapshot?.name ?? "Booking"} · ${String(booking._id).slice(-8)}`,
    customerName: payment.customer?.name ?? "Customer account unavailable",
    amount: payment.amount?.toString?.() ?? String(payment.amount ?? "0.00"),
    currency: payment.currency,
    provider: payment.provider,
    paymentMethod: safePaymentMethod(
      payment.gatewayResponseMetadata?.paymentMethod,
    ),
    paymentStatus: payment.paymentStatus,
    createdAt: payment.createdAt?.toISOString?.() ?? null,
    verifiedAt: payment.verifiedAt?.toISOString?.() ?? null,
  };
}

export async function listManagerPayments(managerId, query) {
  const paymentFilter = { managerId };
  if (query.paymentStatus) paymentFilter.paymentStatus = query.paymentStatus;
  if (query.from || query.to) {
    paymentFilter.createdAt = {};
    if (query.from) paymentFilter.createdAt.$gte = new Date(query.from);
    if (query.to) paymentFilter.createdAt.$lte = new Date(query.to);
  }

  const result = await getCollection("payments")
    .aggregate([
      { $match: paymentFilter },
      {
        $lookup: {
          from: "bookings",
          let: {
            paymentBookingId: "$bookingId",
            paymentCustomerId: "$customerId",
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$paymentBookingId"] },
                    { $eq: ["$managerId", { $literal: managerId }] },
                    { $eq: ["$customerId", "$$paymentCustomerId"] },
                  ],
                },
              },
            },
            { $project: { _id: 1, packageSnapshot: 1, customerId: 1 } },
          ],
          as: "booking",
        },
      },
      { $unwind: "$booking" },
      {
        $lookup: {
          from: "users",
          let: { customerId: "$booking.customerId" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: [{ $toString: "$_id" }, "$$customerId"] },
              },
            },
            { $project: { _id: 0, name: 1 } },
            { $limit: 1 },
          ],
          as: "customer",
        },
      },
      {
        $unwind: {
          path: "$customer",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $facet: {
          data: [
            { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (query.page - 1) * query.limit },
            { $limit: query.limit },
          ],
          total: [{ $count: "count" }],
        },
      },
    ])
    .toArray();

  const facet = result[0] ?? {};
  const documents = facet.data ?? [];
  const total = facet.total?.[0]?.count ?? 0;
  return {
    data: documents.map(serializeManagerPayment),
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
