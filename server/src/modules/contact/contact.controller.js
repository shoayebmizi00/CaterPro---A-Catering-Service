import { sendSuccess } from "../../utils/api-response.js";
import {
  getContactMessages,
  getNewsletterSubscriptions,
  setContactMessageStatus,
  setNewsletterSubscriptionStatus,
  submitContactMessage,
  subscribeToNewsletter,
} from "./contact.service.js";

export async function createContactMessage(request, response) {
  const result = await submitContactMessage(request.validated.body);
  sendSuccess(response, 201, "Your message has been received.", result);
}

export async function createNewsletterSubscription(request, response) {
  const result = await subscribeToNewsletter(request.validated.body.email);
  sendSuccess(response, 201, "Your subscription has been recorded.", result);
}

export async function listAdminContactMessages(request, response) {
  const result = await getContactMessages(request.validated.query);
  sendSuccess(
    response,
    200,
    "Contact messages retrieved.",
    result.data,
    result.meta,
  );
}

export async function updateAdminContactMessage(request, response) {
  const { messageId } = request.validated.params;
  const { status } = request.validated.body;
  await setContactMessageStatus(messageId, status);
  sendSuccess(response, 200, "Contact message status updated.", {
    id: messageId,
    status,
  });
}

export async function listAdminNewsletterSubscriptions(request, response) {
  const result = await getNewsletterSubscriptions(request.validated.query);
  sendSuccess(
    response,
    200,
    "Newsletter subscriptions retrieved.",
    result.data,
    result.meta,
  );
}

export async function updateAdminNewsletterSubscription(request, response) {
  const { subscriptionId } = request.validated.params;
  const { status } = request.validated.body;
  await setNewsletterSubscriptionStatus(subscriptionId, status);
  sendSuccess(response, 200, "Newsletter subscription status updated.", {
    id: subscriptionId,
    status,
  });
}
