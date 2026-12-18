import { sendSuccess } from "../../utils/api-response.js";
import { getCustomerAnalytics } from "./customer-analytics.repository.js";
import { getManagerAnalytics } from "./manager-analytics.repository.js";
import { getAdminAnalytics } from "./admin-analytics.repository.js";

export async function getCustomerAnalyticsController(request, response) {
  const analytics = await getCustomerAnalytics(request.authenticatedUser.id);
  sendSuccess(response, 200, "Customer overview retrieved.", analytics);
}

export async function getManagerAnalyticsController(request, response) {
  const analytics = await getManagerAnalytics(request.authenticatedUser.id);
  sendSuccess(response, 200, "Manager overview retrieved.", analytics);
}

export async function getAdminAnalyticsController(request, response) {
  const analytics = await getAdminAnalytics();
  sendSuccess(response, 200, "Admin overview retrieved.", analytics);
}
