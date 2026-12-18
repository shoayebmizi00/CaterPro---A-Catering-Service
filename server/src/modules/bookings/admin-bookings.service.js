import { AppError } from "../../utils/app-error.js";
import { recordAdminAudit } from "../admin/audit.repository.js";
import {
  findAdminBookingById,
  listAdminBookings,
} from "./admin-bookings.repository.js";

export function searchAdminBookings(query) {
  return listAdminBookings(query);
}

export async function getAdminBooking(bookingId) {
  const booking = await findAdminBookingById(bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  return booking;
}

export async function recordBookingInvestigation(actorId, bookingId, reason) {
  const booking = await findAdminBookingById(bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  await recordAdminAudit({
    actorId,
    action: "BOOKING_INVESTIGATION_RECORDED",
    resourceType: "booking",
    resourceId: bookingId,
    details: { reason },
  });
  return { bookingId, recorded: true };
}
