import { randomUUID } from "node:crypto";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { createNotificationEvent } from "../../services/notifications.js";
import { recordAdminAudit } from "../admin/audit.repository.js";
import {
  cancelBookingByAdmin,
  findAdminBookingById,
  listAdminBookings,
  resolveBookingIssue,
} from "./admin-bookings.repository.js";

const ADMIN_CANCELLABLE_BOOKING_STATUSES = new Set([
  "Pending",
  "Confirmed",
  "Preparation",
  "In Progress",
]);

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

export async function resolveAdminBookingIssue(
  actorId,
  bookingId,
  { status, resolutionNote },
) {
  const booking = await findAdminBookingById(bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  if (booking.issueReport?.status !== "Open") {
    throw new AppError(
      409,
      "BOOKING_ISSUE_NOT_OPEN",
      "This booking has no open issue report.",
    );
  }

  const updated = await resolveBookingIssue(bookingId, {
    status,
    resolutionNote,
    resolvedByUserId: actorId,
  });
  if (!updated) {
    throw new AppError(
      409,
      "BOOKING_ISSUE_ALREADY_RESOLVED",
      "This issue report was already resolved.",
    );
  }

  await recordAdminAudit({
    actorId,
    action:
      status === "Resolved"
        ? "BOOKING_ISSUE_RESOLVED"
        : "BOOKING_ISSUE_DISMISSED",
    resourceType: "booking",
    resourceId: bookingId,
    details: { status, resolutionNote },
  });

  const reporterUserId = updated.issueReport?.reportedByUserId;
  if (reporterUserId) {
    try {
      await createNotificationEvent({
        userId: String(reporterUserId),
        type: "BOOKING_ISSUE_RESOLVED",
        title:
          status === "Resolved"
            ? "Booking issue resolved"
            : "Booking issue reviewed",
        message: `Your reported issue on the ${booking.packageSnapshot?.name ?? "catering"} booking was ${status === "Resolved" ? "resolved" : "dismissed"}. Administrator note: ${resolutionNote}`,
        relatedResource: { type: "booking", id: bookingId },
        dedupeKey: `BOOKING_ISSUE_RESOLVED:${bookingId}:${randomUUID()}`,
      });
    } catch (error) {
      logger.warn(
        { error, bookingId },
        "Booking issue resolution notification could not be persisted",
      );
    }
  }

  return findAdminBookingById(bookingId);
}

export async function cancelAdminBooking(actorId, bookingId, reason) {
  const booking = await findAdminBookingById(bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  if (booking.paymentStatus === "Paid") {
    throw new AppError(
      409,
      "BOOKING_ALREADY_PAID",
      "Paid bookings cannot be cancelled by an administrator.",
    );
  }
  if (!ADMIN_CANCELLABLE_BOOKING_STATUSES.has(booking.bookingStatus)) {
    throw new AppError(
      409,
      "BOOKING_NOT_CANCELLABLE",
      "Only active bookings that are not completed can be cancelled by an administrator.",
    );
  }

  const updated = await cancelBookingByAdmin(
    bookingId,
    booking.bookingStatus,
    actorId,
    reason,
  );
  if (!updated) {
    throw new AppError(
      409,
      "BOOKING_CHANGED",
      "The booking changed before it could be cancelled. Refresh and try again.",
    );
  }

  await recordAdminAudit({
    actorId,
    action: "BOOKING_CANCELLED_BY_ADMIN",
    resourceType: "booking",
    resourceId: bookingId,
    details: { previousStatus: booking.bookingStatus, reason },
  });

  const packageName = booking.packageSnapshot?.name ?? "catering";
  const recipients = [
    {
      id: booking.customer?.id,
      message: `An administrator cancelled your ${packageName} booking. Reason: ${reason}`,
    },
    {
      id: booking.manager?.id,
      message: `An administrator cancelled the ${packageName} booking. Reason: ${reason}`,
    },
  ];
  for (const recipient of recipients) {
    if (!recipient.id) continue;
    try {
      await createNotificationEvent({
        userId: String(recipient.id),
        type: "BOOKING_CANCELLED",
        title: "Booking cancelled by administrator",
        message: recipient.message,
        relatedResource: { type: "booking", id: bookingId },
        dedupeKey: `BOOKING_CANCELLED_BY_ADMIN:${bookingId}:${recipient.id}`,
      });
    } catch (error) {
      logger.warn(
        { error, bookingId },
        "Admin booking cancellation notification could not be persisted",
      );
    }
  }

  return findAdminBookingById(bookingId);
}
