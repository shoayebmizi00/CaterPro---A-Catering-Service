import { sendSuccess } from "../../utils/api-response.js";
import {
  getAdminPayment,
  recordPaymentInvestigation,
  searchAdminPayments,
} from "./admin-payments.service.js";

export async function listAdminPaymentsController(request, response) {
  const result = await searchAdminPayments(request.validated.query);
  sendSuccess(
    response,
    200,
    "Transactions retrieved for administration.",
    result.data,
    result.meta,
  );
}

export async function getAdminPaymentController(request, response) {
  const payment = await getAdminPayment(
    request.validated.params.paymentId,
  );
  sendSuccess(response, 200, "Transaction retrieved for investigation.", payment);
}

export async function recordPaymentInvestigationController(
  request,
  response,
) {
  const result = await recordPaymentInvestigation(
    request.authenticatedUser.id,
    request.validated.params.paymentId,
    request.validated.body.reason,
  );
  sendSuccess(
    response,
    201,
    "Investigation note recorded. Payment status was not changed.",
    result,
  );
}
