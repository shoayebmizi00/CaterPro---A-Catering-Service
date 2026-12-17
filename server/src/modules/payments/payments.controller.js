import { sendSuccess } from "../../utils/api-response.js";
import { listCustomerPayments } from "./payments.repository.js";

export async function listCustomerPaymentsController(request, response) {
  const result = await listCustomerPayments(
    request.authenticatedUser.id,
    request.validated.query,
  );
  sendSuccess(
    response,
    200,
    "Payment history retrieved.",
    result.data,
    result.meta,
  );
}
