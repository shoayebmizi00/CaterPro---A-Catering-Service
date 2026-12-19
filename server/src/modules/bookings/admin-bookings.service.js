import { randomUUID } from "node:crypto";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { createNotificationEvent } from "../../services/notifications.js";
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
  try {
    await createNotificationEvent({
      recipientRole: "admin",
      type: "BOOKING_ISSUE_REPORTED",
      title: "Booking investigation recorded",
      message: `An investigation note was recorded for the ${booking.packageSnapshot?.name ?? "booking"} booking.`,
      relatedResource: { type: "booking", id: bookingId },
      dedupeKey: `BOOKING_ISSUE_REPORTED:${bookingId}:${randomUUID()}`,
    });
  } catch (error) {
    logger.warn(
      { error, bookingId },
      "Booking investigation notification could not be persisted",
    );
  }
  return { bookingId, recorded: true };
}
