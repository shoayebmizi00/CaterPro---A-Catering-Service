import { sendSuccess } from "../../utils/api-response.js";
import {
  decideManagerBooking,
  getManagerBooking,
  reportManagerBookingIssue,
  searchManagerBookings,
  searchManagerEvents,
} from "./bookings.service.js";

export async function listManagerBookingsController(request, response) {
  const result = await searchManagerBookings(
    request.authenticatedUser.id,
    request.validated.query,
  );
  sendSuccess(
    response,
    200,
    "Manager bookings were retrieved.",
    result.data,
    result.meta,
  );
}

export async function getManagerBookingController(request, response) {
  const booking = await getManagerBooking(
    request.authenticatedUser.id,
    request.validated.params.id,
  );
  sendSuccess(response, 200, "Booking retrieved.", booking);
}

export async function reportManagerBookingIssueController(request, response) {
  const booking = await reportManagerBookingIssue(
    request.authenticatedUser.id,
    request.validated.params.id,
    request.validated.body.reason,
  );
  sendSuccess(response, 201, "Booking issue reported.", booking);
}

export async function decideManagerBookingController(request, response) {
  const booking = await decideManagerBooking(
    request.authenticatedUser.id,
    request.validated.params.id,
    request.validated.body,
  );
  sendSuccess(response, 200, "Booking decision recorded.", booking);
}

export async function listManagerEventsController(request, response) {
  const result = await searchManagerEvents(
    request.authenticatedUser.id,
    request.validated.query,
  );
  sendSuccess(
    response,
    200,
    "Manager events were retrieved.",
    result.data,
    result.meta,
  );
}
