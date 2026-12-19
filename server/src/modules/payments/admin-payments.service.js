import { randomUUID } from "node:crypto";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { createNotificationEvent } from "../../services/notifications.js";
import { recordAdminAudit } from "../admin/audit.repository.js";
import {
  findAdminPaymentById,
  listAdminPayments,
} from "./admin-payments.repository.js";

export function searchAdminPayments(query) {
  return listAdminPayments(query);
}

export async function getAdminPayment(paymentId) {
  const payment = await findAdminPaymentById(paymentId);
  if (!payment) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "The payment was not found.");
  }
  return payment;
}

export async function recordPaymentInvestigation(
  actorId,
  paymentId,
  reason,
) {
  const payment = await findAdminPaymentById(paymentId);
  if (!payment) {
    throw new AppError(404, "PAYMENT_NOT_FOUND", "The payment was not found.");
  }
  await recordAdminAudit({
    actorId,
    action: "PAYMENT_INVESTIGATION_RECORDED",
    resourceType: "payment",
    resourceId: paymentId,
    details: { reason },
  });
  try {
    await createNotificationEvent({
      recipientRole: "admin",
      type: "PAYMENT_ISSUE_REPORTED",
      title: "Transaction investigation recorded",
      message:
        "An investigation note was recorded for a payment transaction that needs follow-up.",
      relatedResource: { type: "payment", id: paymentId },
      dedupeKey: `PAYMENT_ISSUE_REPORTED:${paymentId}:${randomUUID()}`,
    });
  } catch (error) {
    logger.warn(
      { error, paymentId },
      "Payment investigation notification could not be persisted",
    );
  }
  return { paymentId, recorded: true };
}
