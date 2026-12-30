import { sendSuccess } from "../../utils/api-response.js";
import {
  cancelCustomerBooking,
  createCustomerBooking,
  getCustomerBooking,
  progressManagerBooking,
  reportCustomerBookingIssue,
  searchCustomerBookings,
} from "./bookings.service.js";

export async function createBookingController(request, response) {
  const booking = await createCustomerBooking(
    request.authenticatedUser.id,
    request.validated.body,
  );
  sendSuccess(response, 201, "Booking request submitted.", booking);
}

export async function listCustomerBookingsController(request, response) {
  const result = await searchCustomerBookings(
    request.authenticatedUser.id,
    request.validated.query,
  );
  sendSuccess(
    response,
    200,
    "Your bookings were retrieved.",
    result.data,
    result.meta,
  );
}

export async function getCustomerBookingController(request, response) {
  const booking = await getCustomerBooking(
    request.authenticatedUser.id,
    request.validated.params.id,
  );
  sendSuccess(response, 200, "Booking retrieved.", booking);
}

export async function cancelCustomerBookingController(request, response) {
  const booking = await cancelCustomerBooking(
    request.authenticatedUser.id,
    request.validated.params.id,
    request.validated.body.reason,
  );
  sendSuccess(response, 200, "Booking cancelled.", booking);
}

export async function reportCustomerBookingIssueController(request, response) {
  const booking = await reportCustomerBookingIssue(
    request.authenticatedUser.id,
    request.validated.params.id,
    request.validated.body.reason,
  );
  sendSuccess(response, 201, "Booking issue reported.", booking);
}

export async function progressManagerBookingController(request, response) {
  const booking = await progressManagerBooking(
    request.authenticatedUser.id,
    request.validated.params.id,
    request.validated.body.status,
  );
  sendSuccess(response, 200, "Event status updated.", booking);
}
