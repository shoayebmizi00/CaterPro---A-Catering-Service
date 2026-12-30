import { sendSuccess } from "../../utils/api-response.js";
import {
  cancelAdminBooking,
  getAdminBooking,
  recordBookingInvestigation,
  resolveAdminBookingIssue,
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

export async function resolveAdminBookingIssueController(request, response) {
  const booking = await resolveAdminBookingIssue(
    request.authenticatedUser.id,
    request.validated.params.id,
    request.validated.body,
  );
  sendSuccess(response, 200, "Booking issue report updated.", booking);
}

export async function cancelAdminBookingController(request, response) {
  const booking = await cancelAdminBooking(
    request.authenticatedUser.id,
    request.validated.params.id,
    request.validated.body.reason,
  );
  sendSuccess(response, 200, "Booking cancelled by administrator.", booking);
}
