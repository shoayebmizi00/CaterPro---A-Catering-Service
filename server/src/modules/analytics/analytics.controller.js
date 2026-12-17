import { sendSuccess } from "../../utils/api-response.js";
import { getCustomerAnalytics } from "./customer-analytics.repository.js";

export async function getCustomerAnalyticsController(request, response) {
  const analytics = await getCustomerAnalytics(request.authenticatedUser.id);
  sendSuccess(response, 200, "Customer overview retrieved.", analytics);
}
