import { randomBytes, randomUUID } from "node:crypto";
import { Decimal128, ObjectId } from "mongodb";
import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";
import { withMongoTransaction } from "../../database/transactions.js";
import { AppError } from "../../utils/app-error.js";
import { toObjectId } from "../../utils/object-id.js";
import { toPaymentMinorUnits } from "./payment-amount.js";
import { toStripeMinorUnits } from "./stripe-amount.js";
import { createPaymentOutcomeNotifications } from "./payment-notifications.js";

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
  {
    key: { bookingId: 1 },
    name: "one_active_payment_per_booking",
    unique: true,
    partialFilterExpression: {
      paymentStatus: { $in: ["Initiated", "PendingVerification"] },
    },
  },
  {
    key: { transactionId: 1 },
    name: "unique_payment_transaction_id",
    unique: true,
    partialFilterExpression: { transactionId: { $type: "string" } },
  },
  {
    key: { stripeSessionId: 1 },
    name: "unique_stripe_checkout_session",
    unique: true,
    partialFilterExpression: { stripeSessionId: { $type: "string" } },
  },
  {
    key: { gatewayTransactionReference: 1 },
    name: "unique_stripe_payment_intent",
    unique: true,
    partialFilterExpression: {
      gatewayTransactionReference: { $type: "string" },
    },
  },
  {
    key: { gatewaySessionKey: 1 },
    name: "unique_sslcommerz_session_key",
    unique: true,
    partialFilterExpression: { gatewaySessionKey: { $type: "string" } },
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
    amount: payment.amount?.toString?.() ?? String(payment.amount ?? "0.00"),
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

const activeStripePaymentStatuses = ["Initiated", "PendingVerification"];

function paymentObjectId(paymentId) {
  return toObjectId(paymentId, "paymentId");
}

function stripePaymentIntentId(checkoutSession) {
  const paymentIntent = checkoutSession.payment_intent;
  return typeof paymentIntent === "string" ? paymentIntent : paymentIntent?.id;
}

function serializeStripePaymentResult(payment) {
  return {
    paymentStatus: payment.paymentStatus,
    verified: Boolean(payment.verification?.verified),
  };
}

export async function findCustomerBookingForPayment(customerId, bookingId) {
  return getCollection("bookings").findOne({
    _id: toObjectId(bookingId, "bookingId"),
    customerId,
  });
}

export async function findCustomerStripePaymentBySession(
  customerId,
  sessionId,
) {
  return getCollection("payments").findOne({
    customerId,
    stripeSessionId: sessionId,
    provider: "Stripe",
  });
}

export async function findStripePaymentById(paymentId) {
  return getCollection("payments").findOne({
    _id: paymentObjectId(paymentId),
    provider: "Stripe",
  });
}

export async function reserveStripePayment(booking, customerId) {
  const payments = getCollection("payments");
  const activePaymentFilter = {
    bookingId: booking._id,
    paymentStatus: { $in: activeStripePaymentStatuses },
  };
  const existing = await payments.findOne(activePaymentFilter);
  if (existing) return existing;

  const now = new Date();
  const payment = {
    _id: new ObjectId(),
    transactionId: `caterpro_${randomUUID()}`,
    bookingId: booking._id,
    customerId,
    managerId: booking.managerId,
    amount: Decimal128.fromString(String(booking.totalAmount)),
    currency: String(booking.currency).toUpperCase(),
    provider: "Stripe",
    paymentStatus: "Initiated",
    verification: { verified: false },
    createdAt: now,
    updatedAt: now,
  };

  try {
    await payments.insertOne(payment);
    return payment;
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const concurrentPayment = await payments.findOne(activePaymentFilter);
    if (concurrentPayment) return concurrentPayment;
    throw error;
  }
}

export async function saveStripeCheckoutSession(paymentId, checkoutSession) {
  const result = await getCollection("payments").updateOne(
    { _id: paymentObjectId(paymentId), provider: "Stripe" },
    {
      $set: {
        stripeSessionId: checkoutSession.id,
        stripeSessionStatus: checkoutSession.status,
        stripePaymentStatus: checkoutSession.payment_status,
        updatedAt: new Date(),
      },
    },
  );
  if (result.matchedCount !== 1) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
  }
}

export async function setStripePaymentStatus(
  paymentId,
  checkoutSession,
  paymentStatus,
  eventId,
) {
  if (!["Failed", "Expired", "PendingVerification"].includes(paymentStatus)) {
    throw new TypeError("Stripe payment status is not supported.");
  }

  return withMongoTransaction(
    async (session) => {
      const payments = getCollection("payments");
      const id = paymentObjectId(paymentId);
      const current = await payments.findOne(
        { _id: id, provider: "Stripe" },
        { session },
      );
      if (!current) {
        throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
      }
      if (current.paymentStatus === "Paid") {
        return serializeStripePaymentResult(current);
      }

      const now = new Date();
      const result = await payments.updateOne(
        {
          _id: id,
          provider: "Stripe",
          paymentStatus: { $in: activeStripePaymentStatuses },
        },
        {
          $set: {
            paymentStatus,
            stripeSessionId: checkoutSession.id,
            stripeSessionStatus: checkoutSession.status,
            stripePaymentStatus: checkoutSession.payment_status,
            verification: {
              verified: false,
              source: eventId ? "stripe-webhook" : "stripe-session-retrieval",
              checkedAt: now,
              stripePaymentStatus: checkoutSession.payment_status,
            },
            ...(eventId ? { stripeEventId: eventId } : {}),
            updatedAt: now,
          },
        },
        { session },
      );
      if (result.matchedCount !== 1) {
        const updated = await payments.findOne(
          { _id: id, provider: "Stripe" },
          { session },
        );
        if (!updated) {
          throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
        }
        return serializeStripePaymentResult(updated);
      }

      if (paymentStatus === "Failed") {
        await createPaymentOutcomeNotifications(
          {
            paymentId: String(current._id),
            customerId: current.customerId,
            managerId: current.managerId,
            paymentStatus,
            amount: current.amount.toString(),
            currency: current.currency,
          },
          session,
        );
      }
      return { paymentStatus, verified: false };
    },
    {
      unsupportedCode: "PAYMENT_TRANSACTIONS_REQUIRED",
      unsupportedMessage:
        "Stripe status updates require MongoDB transactions. Configure a replica set or MongoDB Atlas.",
    },
  );
}

export async function settleStripePayment(
  paymentId,
  checkoutSession,
  { eventId, verificationSource = "stripe-webhook" } = {},
) {
  return withMongoTransaction(
    async (session) => {
      const payments = getCollection("payments");
      const bookings = getCollection("bookings");
      const id = paymentObjectId(paymentId);
      const payment = await payments.findOne(
        { _id: id, provider: "Stripe" },
        { session },
      );
      if (!payment) {
        throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
      }
      if (payment.paymentStatus === "Paid") {
        return serializeStripePaymentResult(payment);
      }
      if (!activeStripePaymentStatuses.includes(payment.paymentStatus)) {
        throw new AppError(
          422,
          "PAYMENT_NOT_ELIGIBLE",
          "This payment is no longer eligible for settlement.",
        );
      }

      const booking = await bookings.findOne(
        { _id: payment.bookingId },
        { session },
      );
      if (!booking) {
        throw new AppError(404, "BOOKING_NOT_FOUND", "Booking not found.");
      }
      if (
        booking.bookingStatus !== "Completed" ||
        booking.paymentStatus !== "Unpaid"
      ) {
        throw new AppError(
          422,
          "PAYMENT_NOT_ELIGIBLE",
          "Only completed, unpaid bookings are eligible for payment.",
        );
      }

      const expectedAmount = toStripeMinorUnits(booking.totalAmount);
      if (
        checkoutSession.amount_total !== expectedAmount ||
        String(checkoutSession.currency).toUpperCase() !==
          String(booking.currency).toUpperCase() ||
        toStripeMinorUnits(payment.amount) !== expectedAmount
      ) {
        throw new AppError(
          422,
          "PAYMENT_AMOUNT_MISMATCH",
          "The Stripe amount does not match the stored booking total.",
        );
      }
      if (
        checkoutSession.status !== "complete" ||
        checkoutSession.payment_status !== "paid"
      ) {
        throw new AppError(
          422,
          "PAYMENT_VERIFICATION_FAILED",
          "Stripe has not confirmed a successful payment.",
        );
      }

      const now = new Date();
      const paymentUpdate = await payments.updateOne(
        {
          _id: id,
          paymentStatus: { $in: activeStripePaymentStatuses },
        },
        {
          $set: {
            paymentStatus: "Paid",
            stripeSessionId: checkoutSession.id,
            stripeSessionStatus: checkoutSession.status,
            stripePaymentStatus: checkoutSession.payment_status,
            gatewayTransactionReference: stripePaymentIntentId(checkoutSession),
            ...(eventId ? { stripeEventId: eventId } : {}),
            verification: {
              verified: true,
              source: verificationSource,
              checkedAt: now,
            },
            verifiedAt: now,
            updatedAt: now,
          },
        },
        { session },
      );
      if (paymentUpdate.matchedCount !== 1) {
        throw new AppError(
          409,
          "PAYMENT_ALREADY_PAID",
          "This payment has already been settled.",
        );
      }

      const bookingUpdate = await bookings.updateOne(
        {
          _id: booking._id,
          bookingStatus: "Completed",
          paymentStatus: "Unpaid",
        },
        { $set: { paymentStatus: "Paid", updatedAt: now } },
        { session },
      );
      if (bookingUpdate.matchedCount !== 1) {
        throw new AppError(
          409,
          "PAYMENT_NOT_ELIGIBLE",
          "The booking is no longer eligible for payment.",
        );
      }

      await createPaymentOutcomeNotifications(
        {
          paymentId: String(payment._id),
          customerId: payment.customerId,
          managerId: payment.managerId,
          paymentStatus: "Paid",
          amount: payment.amount.toString(),
          currency: payment.currency,
          packageName: booking.packageSnapshot?.name,
        },
        session,
      );
      return { paymentStatus: "Paid", verified: true };
    },
    {
      unsupportedCode: "PAYMENT_TRANSACTIONS_REQUIRED",
      unsupportedMessage:
        "Stripe settlement requires MongoDB transactions. Configure a replica set or MongoDB Atlas.",
    },
  );
}

const activeSslCommerzPaymentStatuses = [
  "Initiated",
  "PendingVerification",
  "Paid",
];

function serializeSslCommerzPaymentResult(payment) {
  return {
    paymentStatus: payment.paymentStatus,
    verified: Boolean(payment.verification?.verified),
  };
}

export async function findBookingByIdForPayment(bookingId) {
  return getCollection("bookings").findOne({
    _id: toObjectId(String(bookingId), "bookingId"),
  });
}

export async function findSslCommerzPaymentByTransactionId(transactionId) {
  return getCollection("payments").findOne({
    transactionId,
    provider: "SSLCommerz",
  });
}

export async function findCustomerSslCommerzPaymentByTransactionId(
  customerId,
  transactionId,
) {
  return getCollection("payments").findOne({
    customerId,
    transactionId,
    provider: "SSLCommerz",
  });
}

export async function reserveSslCommerzPayment(booking, customerId) {
  const payments = getCollection("payments");
  const activePaymentFilter = {
    bookingId: booking._id,
    paymentStatus: { $in: activeSslCommerzPaymentStatuses },
  };
  const existing = await payments.findOne(activePaymentFilter);
  if (existing) return existing;

  const now = new Date();
  const payment = {
    _id: new ObjectId(),
    transactionId: `cp_${randomBytes(10).toString("hex")}`,
    bookingId: booking._id,
    customerId,
    managerId: booking.managerId,
    amount: Decimal128.fromString(String(booking.totalAmount)),
    currency: String(booking.currency).toUpperCase(),
    provider: "SSLCommerz",
    paymentStatus: "Initiated",
    verification: { verified: false },
    createdAt: now,
    updatedAt: now,
  };

  try {
    await payments.insertOne(payment);
    return payment;
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const concurrentPayment = await payments.findOne(activePaymentFilter);
    if (concurrentPayment) return concurrentPayment;
    throw error;
  }
}

export async function saveSslCommerzSession(
  paymentId,
  { sessionKey, redirectUrl },
) {
  const result = await getCollection("payments").updateOne(
    { _id: paymentObjectId(paymentId), provider: "SSLCommerz" },
    {
      $set: {
        ...(sessionKey ? { gatewaySessionKey: sessionKey } : {}),
        gatewayRedirectUrl: redirectUrl,
        updatedAt: new Date(),
      },
    },
  );
  if (result.matchedCount !== 1) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
  }
}

export async function recordSslCommerzCallbackMetadata(paymentId, metadata) {
  const now = new Date();
  const fields = { updatedAt: now };
  if (metadata.valId) fields.gatewayValId = metadata.valId;
  if (metadata.bankTranId) fields.gatewayBankTranId = metadata.bankTranId;
  if (metadata.status) {
    fields["gatewayResponseMetadata.gatewayStatus"] = metadata.status.slice(
      0,
      50,
    );
  }
  if (metadata.paymentMethod) {
    fields["gatewayResponseMetadata.paymentMethod"] =
      metadata.paymentMethod.slice(0, 60);
  }

  await getCollection("payments").updateOne(
    { _id: paymentObjectId(paymentId), provider: "SSLCommerz" },
    { $set: fields },
  );
}

export async function setSslCommerzPaymentStatus(
  paymentId,
  paymentStatus,
  { providerReference, metadata = {}, source = "sslcommerz-callback" } = {},
) {
  if (!["Failed", "Cancelled", "PendingVerification"].includes(paymentStatus)) {
    throw new TypeError("SSLCommerz payment status is not supported.");
  }

  return withMongoTransaction(
    async (session) => {
      const payments = getCollection("payments");
      const bookings = getCollection("bookings");
      const id = paymentObjectId(paymentId);
      const current = await payments.findOne(
        { _id: id, provider: "SSLCommerz" },
        { session },
      );
      if (!current) {
        throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
      }
      if (current.paymentStatus === "Paid") {
        return serializeSslCommerzPaymentResult(current);
      }
      if (
        !["Initiated", "PendingVerification"].includes(current.paymentStatus)
      ) {
        return serializeSslCommerzPaymentResult(current);
      }

      const now = new Date();
      const result = await payments.updateOne(
        {
          _id: id,
          provider: "SSLCommerz",
          paymentStatus: { $in: ["Initiated", "PendingVerification"] },
        },
        {
          $set: {
            paymentStatus,
            ...(providerReference
              ? { gatewayTransactionReference: String(providerReference) }
              : {}),
            ...(metadata.valId ? { gatewayValId: metadata.valId } : {}),
            ...(metadata.bankTranId
              ? { gatewayBankTranId: metadata.bankTranId }
              : {}),
            ...(metadata.status
              ? {
                  "gatewayResponseMetadata.gatewayStatus": String(
                    metadata.status,
                  ).slice(0, 50),
                }
              : {}),
            ...(metadata.paymentMethod
              ? {
                  "gatewayResponseMetadata.paymentMethod": String(
                    metadata.paymentMethod,
                  ).slice(0, 60),
                }
              : {}),
            verification: {
              verified: false,
              source,
              checkedAt: now,
              gatewayStatus: metadata.status ?? paymentStatus,
            },
            updatedAt: now,
          },
        },
        { session },
      );
      if (result.matchedCount !== 1) {
        const updated = await payments.findOne(
          { _id: id, provider: "SSLCommerz" },
          { session },
        );
        if (!updated) {
          throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
        }
        return serializeSslCommerzPaymentResult(updated);
      }

      if (paymentStatus === "Failed") {
        const booking = await bookings.findOne(
          { _id: current.bookingId },
          { session, projection: { packageSnapshot: 1 } },
        );
        await createPaymentOutcomeNotifications(
          {
            paymentId: String(current._id),
            customerId: current.customerId,
            managerId: current.managerId,
            paymentStatus,
            amount: current.amount.toString(),
            currency: current.currency,
            packageName: booking?.packageSnapshot?.name,
          },
          session,
        );
      }
      return { paymentStatus, verified: false };
    },
    {
      unsupportedCode: "PAYMENT_TRANSACTIONS_REQUIRED",
      unsupportedMessage:
        "SSLCommerz status updates require MongoDB transactions. Configure a replica set or MongoDB Atlas.",
    },
  );
}

export async function settleSslCommerzPayment(
  paymentId,
  validation,
  { source = "sslcommerz-callback" } = {},
) {
  return withMongoTransaction(
    async (session) => {
      const payments = getCollection("payments");
      const bookings = getCollection("bookings");
      const id = paymentObjectId(paymentId);
      const payment = await payments.findOne(
        { _id: id, provider: "SSLCommerz" },
        { session },
      );
      if (!payment) {
        throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment not found.");
      }
      if (payment.paymentStatus === "Paid") {
        return serializeSslCommerzPaymentResult(payment);
      }
      if (
        !["Initiated", "PendingVerification"].includes(payment.paymentStatus)
      ) {
        throw new AppError(
          422,
          "PAYMENT_NOT_ELIGIBLE",
          "This payment is no longer eligible for settlement.",
        );
      }

      const booking = await bookings.findOne(
        { _id: payment.bookingId },
        { session },
      );
      if (!booking) {
        throw new AppError(404, "BOOKING_NOT_FOUND", "Booking not found.");
      }
      if (
        booking.bookingStatus !== "Completed" ||
        booking.paymentStatus !== "Unpaid"
      ) {
        throw new AppError(
          422,
          "PAYMENT_NOT_ELIGIBLE",
          "Only completed, unpaid bookings are eligible for payment.",
        );
      }

      const expectedAmount = toPaymentMinorUnits(booking.totalAmount);
      if (
        String(validation.currency ?? "").toUpperCase() !==
        String(booking.currency).toUpperCase()
      ) {
        throw new AppError(
          422,
          "PAYMENT_CURRENCY_MISMATCH",
          "The SSLCommerz currency does not match the stored booking currency.",
        );
      }
      if (
        toPaymentMinorUnits(validation.amount, "PAYMENT_AMOUNT_MISMATCH") !==
          expectedAmount ||
        toPaymentMinorUnits(payment.amount) !== expectedAmount
      ) {
        throw new AppError(
          422,
          "PAYMENT_AMOUNT_MISMATCH",
          "The SSLCommerz amount does not match the stored booking total.",
        );
      }
      if (
        validation.tran_id !== payment.transactionId ||
        !["VALID", "VALIDATED"].includes(
          String(validation.status ?? "").toUpperCase(),
        )
      ) {
        throw new AppError(
          422,
          "PAYMENT_VERIFICATION_FAILED",
          "SSLCommerz has not confirmed a successful payment.",
        );
      }

      const now = new Date();
      const providerReference =
        validation.bank_tran_id || validation.val_id || undefined;
      const paymentMethod =
        validation.card_type ||
        validation.card_brand ||
        validation.payment_type ||
        undefined;
      const paymentUpdate = await payments.updateOne(
        {
          _id: id,
          provider: "SSLCommerz",
          paymentStatus: { $in: ["Initiated", "PendingVerification"] },
        },
        {
          $set: {
            paymentStatus: "Paid",
            ...(validation.val_id ? { gatewayValId: validation.val_id } : {}),
            ...(validation.bank_tran_id
              ? { gatewayBankTranId: validation.bank_tran_id }
              : {}),
            ...(providerReference
              ? { gatewayTransactionReference: String(providerReference) }
              : {}),
            ...(paymentMethod
              ? {
                  "gatewayResponseMetadata.paymentMethod": String(
                    paymentMethod,
                  ).slice(0, 60),
                }
              : {}),
            "gatewayResponseMetadata.gatewayStatus": String(
              validation.status,
            ).slice(0, 50),
            verification: {
              verified: true,
              source,
              checkedAt: now,
              gatewayStatus: validation.status,
              valId: validation.val_id ?? null,
              amountMatched: true,
              currencyMatched: true,
            },
            verifiedAt: now,
            updatedAt: now,
          },
        },
        { session },
      );
      if (paymentUpdate.matchedCount !== 1) {
        const latest = await payments.findOne(
          { _id: id, provider: "SSLCommerz" },
          { session },
        );
        if (latest?.paymentStatus === "Paid") {
          return serializeSslCommerzPaymentResult(latest);
        }
        throw new AppError(
          409,
          "PAYMENT_ALREADY_PAID",
          "This payment has already been settled.",
        );
      }

      const bookingUpdate = await bookings.updateOne(
        {
          _id: booking._id,
          bookingStatus: "Completed",
          paymentStatus: "Unpaid",
        },
        { $set: { paymentStatus: "Paid", updatedAt: now } },
        { session },
      );
      if (bookingUpdate.matchedCount !== 1) {
        throw new AppError(
          409,
          "PAYMENT_NOT_ELIGIBLE",
          "The booking is no longer eligible for payment.",
        );
      }

      await createPaymentOutcomeNotifications(
        {
          paymentId: String(payment._id),
          customerId: payment.customerId,
          managerId: payment.managerId,
          paymentStatus: "Paid",
          amount: payment.amount.toString(),
          currency: payment.currency,
          packageName: booking.packageSnapshot?.name,
        },
        session,
      );
      return { paymentStatus: "Paid", verified: true };
    },
    {
      unsupportedCode: "PAYMENT_TRANSACTIONS_REQUIRED",
      unsupportedMessage:
        "SSLCommerz settlement requires MongoDB transactions. Configure a replica set or MongoDB Atlas.",
    },
  );
}
