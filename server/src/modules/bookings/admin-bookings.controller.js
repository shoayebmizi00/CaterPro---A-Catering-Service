import { sendSuccess } from "../../utils/api-response.js";
import {
  getAdminBooking,
  recordBookingInvestigation,
  searchAdminBookings,
} from "./admin-bookings.service.js";

export async function listAdminBookingsController(request, response) {
  const result = await searchAdminBookings(request.validated.query);
  sendSuccess(
    response,
    200,
    "Bookings retrieved for administration.",
    result.data,
    result.meta,
  );
}

export async function getAdminBookingController(request, response) {
  const booking = await getAdminBooking(request.validated.params.id);
  sendSuccess(response, 200, "Booking retrieved for investigation.", booking);
}

export async function recordBookingInvestigationController(
  request,
  response,
) {
  const result = await recordBookingInvestigation(
    request.authenticatedUser.id,
    request.validated.params.id,
    request.validated.body.reason,
  );
  sendSuccess(
    response,
    201,
    "Investigation note recorded. Booking workflow status was not changed.",
    result,
  );
}
