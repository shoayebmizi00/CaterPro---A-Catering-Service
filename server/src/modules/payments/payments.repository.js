import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";

registerCollectionIndexes("payments", [
  {
    key: { customerId: 1, createdAt: -1, _id: -1 },
    name: "customer_payment_history",
  },
  {
    key: { managerId: 1, createdAt: -1, _id: -1 },
    name: "manager_payment_history",
  },
  {
    key: { paymentStatus: 1, createdAt: -1, _id: -1 },
    name: "admin_payment_history",
  },
  {
    key: { customerId: 1, paymentStatus: 1, verifiedAt: -1 },
    name: "customer_payment_revenue",
  },
  {
    key: { managerId: 1, paymentStatus: 1, verifiedAt: -1 },
    name: "manager_payment_revenue",
  },
  {
    key: { paymentStatus: 1, verifiedAt: -1, _id: -1 },
    name: "admin_payment_revenue",
  },
]);

function serializePayment(payment) {
  const booking = payment.booking?.[0];
  return {
    id: String(payment._id),
    transactionId: payment.transactionId,
    bookingId: String(payment.bookingId),
    bookingReference: booking?.packageSnapshot?.name
      ? `${booking.packageSnapshot.name} · ${String(payment.bookingId).slice(-8)}`
      : String(payment.bookingId),
    eventDate: booking?.eventDate?.toISOString?.() ?? null,
    amount:
      payment.amount?.toString?.() ?? String(payment.amount ?? "0.00"),
    currency: payment.currency,
    provider: payment.provider,
    paymentStatus: payment.paymentStatus,
    createdAt: payment.createdAt?.toISOString?.() ?? null,
    verifiedAt: payment.verifiedAt?.toISOString?.() ?? null,
  };
}

export async function listCustomerPayments(customerId, query) {
  const filter = { customerId };
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }
  const payments = getCollection("payments");
  const [documents, total] = await Promise.all([
    payments
      .aggregate([
        { $match: filter },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: (query.page - 1) * query.limit },
        { $limit: query.limit },
        {
          $lookup: {
            from: "bookings",
            let: { paymentBookingId: "$bookingId", ownerId: "$customerId" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$_id", "$$paymentBookingId"] },
                      { $eq: ["$customerId", "$$ownerId"] },
                    ],
                  },
                },
              },
              { $project: { packageSnapshot: 1, eventDate: 1 } },
            ],
            as: "booking",
          },
        },
      ])
      .toArray(),
    payments.countDocuments(filter),
  ]);
  return {
    data: documents.map(serializePayment),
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
