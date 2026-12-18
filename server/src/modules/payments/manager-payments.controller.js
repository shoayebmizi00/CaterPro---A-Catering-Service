import { sendSuccess } from "../../utils/api-response.js";
import { listManagerPayments } from "./manager-payments.repository.js";

export async function listManagerPaymentsController(request, response) {
  const result = await listManagerPayments(
    request.authenticatedUser.id,
    request.validated.query,
  );
  sendSuccess(
    response,
    200,
    "Manager payment history retrieved.",
    result.data,
    result.meta,
  );
}
