import { AppError } from "../../utils/app-error.js";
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
  return { paymentId, recorded: true };
}
