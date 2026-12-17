import { AppError } from "../../utils/app-error.js";
import {
  insertContactMessage,
  listContactMessages,
  listNewsletterSubscriptions,
  updateContactMessageStatus,
  updateNewsletterSubscriptionStatus,
  upsertNewsletterSubscription,
} from "./contact.repository.js";

export async function submitContactMessage(submission) {
  const id = await insertContactMessage(submission);
  return { id };
}

export async function subscribeToNewsletter(email) {
  await upsertNewsletterSubscription(email);
  return { subscribed: true };
}

export async function getContactMessages(query) {
  return listContactMessages(query);
}

export async function setContactMessageStatus(messageId, status) {
  const updated = await updateContactMessageStatus(messageId, status);
  if (!updated) {
    throw new AppError(
      404,
      "CONTACT_MESSAGE_NOT_FOUND",
      "The contact message was not found.",
    );
  }
}

export async function getNewsletterSubscriptions(query) {
  return listNewsletterSubscriptions(query);
}

export async function setNewsletterSubscriptionStatus(
  subscriptionId,
  status,
) {
  const updated = await updateNewsletterSubscriptionStatus(
    subscriptionId,
    status,
  );
  if (!updated) {
    throw new AppError(
      404,
      "NEWSLETTER_SUBSCRIPTION_NOT_FOUND",
      "The newsletter subscription was not found.",
    );
  }
}
