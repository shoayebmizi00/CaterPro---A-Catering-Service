import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";
import { toObjectId } from "../../utils/object-id.js";

registerCollectionIndexes("contact_messages", [
  {
    key: { status: 1, createdAt: -1 },
    name: "contact_message_status_created",
  },
]);

registerCollectionIndexes("newsletter_subscriptions", [
  {
    key: { email: 1 },
    name: "uniq_newsletter_email",
    unique: true,
  },
  {
    key: { status: 1, createdAt: -1 },
    name: "newsletter_status_created",
  },
]);

export async function insertContactMessage(submission) {
  const now = new Date();
  const result = await getCollection("contact_messages").insertOne({
    ...submission,
    status: "new",
    createdAt: now,
    updatedAt: now,
  });

  return String(result.insertedId);
}

export async function upsertNewsletterSubscription(email) {
  const now = new Date();
  await getCollection("newsletter_subscriptions").updateOne(
    { email },
    {
      $set: {
        status: "active",
        consentAt: now,
        consentVersion: "v1",
        updatedAt: now,
      },
      $setOnInsert: { email, createdAt: now },
    },
    { upsert: true },
  );
}

export async function listContactMessages({ page, limit, status }) {
  const filter = status ? { status } : {};
  const collection = getCollection("contact_messages");
  const [documents, total] = await Promise.all([
    collection
      .find(filter, {
        projection: {
          name: 1,
          email: 1,
          subject: 1,
          message: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return {
    data: documents.map((document) => ({
      id: String(document._id),
      name: document.name,
      email: document.email,
      subject: document.subject,
      message: document.message,
      status: document.status,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    })),
    meta: paginationMeta(page, limit, total),
  };
}

export async function updateContactMessageStatus(messageId, status) {
  const result = await getCollection("contact_messages").updateOne(
    { _id: toObjectId(messageId, "messageId") },
    { $set: { status, updatedAt: new Date() } },
  );

  return result.matchedCount === 1;
}

export async function listNewsletterSubscriptions({ page, limit, status }) {
  const filter = status ? { status } : {};
  const collection = getCollection("newsletter_subscriptions");
  const [documents, total] = await Promise.all([
    collection
      .find(filter, {
        projection: {
          email: 1,
          status: 1,
          consentAt: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    collection.countDocuments(filter),
  ]);

  return {
    data: documents.map((document) => ({
      id: String(document._id),
      email: document.email,
      status: document.status,
      consentAt: document.consentAt,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    })),
    meta: paginationMeta(page, limit, total),
  };
}

export async function updateNewsletterSubscriptionStatus(
  subscriptionId,
  status,
) {
  const result = await getCollection("newsletter_subscriptions").updateOne(
    { _id: toObjectId(subscriptionId, "subscriptionId") },
    { $set: { status, updatedAt: new Date() } },
  );

  return result.matchedCount === 1;
}

function paginationMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    hasNextPage: page * limit < total,
    hasPreviousPage: page > 1,
  };
}
