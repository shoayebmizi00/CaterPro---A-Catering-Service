import { randomUUID } from "node:crypto";
import { Decimal128 } from "mongodb";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { toObjectId } from "../../utils/object-id.js";
import { createNotificationEvent } from "../../services/notifications.js";
import {
  cancelPendingCustomerBooking,
  createBookingIssueReport,
  findManagerBooking,
  findManagerBookingForUpdate,
  findBookingPackage,
  findCustomerBooking,
  insertBooking,
  listManagerBookings,
  listManagerEvents,
  listCustomerBookings,
  lockBookablePackage,
  serializeBooking,
  transitionManagerBookingEvent,
  transitionPendingManagerBooking,
  withBookingTransaction,
} from "./bookings.repository.js";

const MAX_SAFE_MINOR_UNITS = BigInt(Number.MAX_SAFE_INTEGER);

function parseBdtMinorUnits(price) {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(price);
  if (!match) {
    throw new AppError(
      500,
      "PACKAGE_PRICE_INVALID",
      "The package price is not in a supported monetary format.",
    );
  }
  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  const amount = whole * 100n + fraction;
  if (amount <= 0n) {
    throw new AppError(
      500,
      "PACKAGE_PRICE_INVALID",
      "The package price must be greater than zero.",
    );
  }
  return amount;
}

function minorUnitsToDecimal(amount) {
  return `${amount / 100n}.${String(amount % 100n).padStart(2, "0")}`;
}

function packageImagesSnapshot(images) {
  return (Array.isArray(images) ? images : [])
    .slice()
    .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
    .map(({ url, publicId, width, height, sortOrder }) => ({
      url,
      publicId,
      width,
      height,
      sortOrder: sortOrder ?? 0,
    }));
}

function menuSnapshot(menuItems) {
  return (Array.isArray(menuItems) ? menuItems : [])
    .slice()
    .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
    .map((item) => ({
      name: item.name,
      description: item.description ?? "",
      category: item.category ?? "Other",
      image: item.image
        ? {
            url: item.image.url,
            publicId: item.image.publicId,
            width: item.image.width,
            height: item.image.height,
          }
        : null,
      isVegetarian: item.isVegetarian === true,
      isIncluded: item.isIncluded !== false,
      sortOrder: item.sortOrder ?? 0,
    }));
}

function assertFutureEventDate(eventDate) {
  const date = new Date(eventDate);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
    throw new AppError(
      400,
      "INVALID_EVENT_DATE",
      "Choose an event date and time in the future.",
    );
  }
  return date;
}

function assertBookablePackage(context) {
  if (!context) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  const { packageDocument, category, manager } = context;
  if (
    packageDocument.publicationStatus !== "published" ||
    packageDocument.isActive === false ||
    !category ||
    category.isActive !== true
  ) {
    throw new AppError(
      422,
      "PACKAGE_NOT_BOOKABLE",
      "This package is not currently available for booking.",
    );
  }
  if (!manager || manager.role !== "manager" || manager.status !== "active") {
    throw new AppError(
      422,
      "MANAGER_INACTIVE",
      "The catering manager is not currently accepting booking requests.",
    );
  }
  if ((packageDocument.currency ?? "BDT") !== "BDT") {
    throw new AppError(
      500,
      "PACKAGE_CURRENCY_INVALID",
      "The package currency is not supported for booking.",
    );
  }
}

function assertGuestCount(packageDocument, guestCount) {
  if (
    guestCount < packageDocument.minGuestCount ||
    (Number.isInteger(packageDocument.maxGuestCount) &&
      guestCount > packageDocument.maxGuestCount)
  ) {
    throw new AppError(
      422,
      "GUEST_COUNT_OUT_OF_RANGE",
      "Guest count must meet the package minimum and maximum, if one is set.",
    );
  }
}

function createBookingDocument(customerId, input, context, eventDate) {
  const { packageDocument, category } = context;
  const pricePerPersonMinor = parseBdtMinorUnits(
    packageDocument.pricePerPerson.toString(),
  );
  const totalMinor = pricePerPersonMinor * BigInt(input.guestCount);
  if (totalMinor > MAX_SAFE_MINOR_UNITS) {
    throw new AppError(
      422,
      "BOOKING_AMOUNT_OUT_OF_RANGE",
      "The booking total exceeds the supported monetary limit.",
    );
  }

  const pricePerPerson = minorUnitsToDecimal(pricePerPersonMinor);
  const totalAmount = minorUnitsToDecimal(totalMinor);
  const menu = menuSnapshot(packageDocument.menuItems);
  const now = new Date();
  return {
    customerId,
    managerId: String(packageDocument.managerId),
    packageId: toObjectId(String(packageDocument._id), "packageId"),
    eventType: input.eventType,
    eventDate,
    eventLocation: { ...input.eventLocation },
    guestCount: input.guestCount,
    specialInstructions: input.specialInstructions,
    packageSnapshot: {
      name: packageDocument.name,
      slug: packageDocument.slug,
      description: packageDocument.description,
      categoryName: category.name,
      images: packageImagesSnapshot(packageDocument.images),
      additionalInformation: packageDocument.additionalInformation ?? "",
    },
    menuSnapshot: menu,
    pricePerPersonSnapshot: Decimal128.fromString(pricePerPerson),
    totalAmount: Decimal128.fromString(totalAmount),
    currency: "BDT",
    bookingStatus: "Pending",
    paymentStatus: "Unpaid",
    eventProgress: {
      confirmedAt: null,
      preparationAt: null,
      inProgressAt: null,
      completedAt: null,
      rejectedAt: null,
    },
    decision: null,
    statusHistory: [
      {
        from: null,
        to: "Pending",
        actorRole: "customer",
        changedByUserId: customerId,
        reason: null,
        changedAt: now,
      },
    ],
    paymentEligibleAt: null,
    cancellation: null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function createCustomerBooking(customerId, input) {
  assertFutureEventDate(input.eventDate);

  return withBookingTransaction(async (session) => {
    const context = await findBookingPackage(input.packageId, session);
    assertBookablePackage(context);
    assertGuestCount(context.packageDocument, input.guestCount);
    const eventDate = assertFutureEventDate(input.eventDate);

    const booking = createBookingDocument(customerId, input, context, eventDate);
    if (!(await lockBookablePackage(input.packageId, session))) {
      throw new AppError(
        422,
        "PACKAGE_NOT_BOOKABLE",
        "This package is no longer available for booking.",
      );
    }
    const created = await insertBooking(booking, session);
    const bookingId = created.id;
    const packageName =
      created.packageSnapshot?.name ?? booking.packageSnapshot.name;

    await createNotificationEvent(
      {
        userId: customerId,
        type: "BOOKING_SUBMITTED",
        title: "Booking request submitted",
        message: `Your ${packageName} booking request was submitted and is awaiting manager review.`,
        bookingId,
      },
      session,
    );
    await createNotificationEvent(
      {
        userId: booking.managerId,
        type: "BOOKING_REQUEST_RECEIVED",
        title: "New booking request",
        message: `A new ${packageName} booking request needs your review.`,
        bookingId,
      },
      session,
    );
    await createNotificationEvent(
      {
        recipientRole: "admin",
        type: "BOOKING_REQUEST_RECEIVED",
        title: "New booking request",
        message: `A new ${packageName} booking request was submitted on the platform.`,
        bookingId,
      },
      session,
    );
    return created;
  });
}

export async function searchCustomerBookings(customerId, query) {
  return listCustomerBookings(customerId, query);
}

export async function getCustomerBooking(customerId, bookingId) {
  const booking = await findCustomerBooking(customerId, bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  return booking;
}

export async function cancelCustomerBooking(customerId, bookingId, reason) {
  return withBookingTransaction(async (session) => {
    const result = await cancelPendingCustomerBooking(
      customerId,
      bookingId,
      reason,
      session,
    );
    if (!result) {
      throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
    }
    if (!result.cancelled) {
      throw new AppError(
        409,
        "BOOKING_NOT_CANCELLABLE",
        "Only Pending bookings can be cancelled.",
      );
    }

    const packageName =
      result.booking.packageSnapshot?.name ?? "catering";
    const cancelledBookingId = String(result.booking.id ?? bookingId);
    await createNotificationEvent(
      {
        userId: customerId,
        type: "BOOKING_CANCELLED",
        title: "Booking request cancelled",
        message: `Your ${packageName} booking request was cancelled.`,
        bookingId: cancelledBookingId,
      },
      session,
    );

    const managerId = result.managerId ?? result.booking.managerId;
    if (managerId) {
      await createNotificationEvent(
        {
          userId: String(managerId),
          type: "BOOKING_CANCELLED",
          title: "Customer cancelled a booking request",
          message: `The customer cancelled the Pending ${packageName} booking request.`,
          bookingId: cancelledBookingId,
        },
        session,
      );
    }
    await createNotificationEvent(
      {
        recipientRole: "admin",
        type: "BOOKING_CANCELLED",
        title: "Booking request cancelled",
        message: `A Pending ${packageName} booking request was cancelled by the customer.`,
        bookingId: cancelledBookingId,
      },
      session,
    );
    return result.booking;
  });
}

async function reportBookingIssueForOwner(
  ownerFilter,
  bookingId,
  reporter,
  reason,
) {
  const result = await createBookingIssueReport(ownerFilter, {
    reason,
    reportedByRole: reporter.role,
    reportedByUserId: reporter.userId,
  });
  if (!result) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  if (result.alreadyOpen) {
    throw new AppError(
      409,
      "BOOKING_ISSUE_ALREADY_OPEN",
      "This booking already has an open issue report.",
    );
  }
  if (result.booking.issueReport?.status !== "Open") {
    throw new AppError(
      409,
      "BOOKING_ISSUE_NOT_RECORDED",
      "The issue report could not be recorded. Please try again.",
    );
  }

  try {
    await createNotificationEvent({
      recipientRole: "admin",
      type: "BOOKING_ISSUE_REPORTED",
      title: "Booking issue reported",
      message: `A ${reporter.role} reported an issue with the ${result.booking.packageSnapshot?.name ?? "catering"} booking.`,
      relatedResource: { type: "booking", id: bookingId },
      dedupeKey: `BOOKING_ISSUE_REPORTED:${bookingId}:${randomUUID()}`,
    });
  } catch (error) {
    logger.warn(
      { error, bookingId },
      "Booking issue notification could not be persisted",
    );
  }
  return result.booking;
}

export async function reportCustomerBookingIssue(customerId, bookingId, reason) {
  return reportBookingIssueForOwner(
    { _id: toObjectId(bookingId, "id"), customerId },
    bookingId,
    { role: "customer", userId: customerId },
    reason,
  );
}

export async function reportManagerBookingIssue(managerId, bookingId, reason) {
  return reportBookingIssueForOwner(
    { _id: toObjectId(bookingId, "id"), managerId },
    bookingId,
    { role: "manager", userId: managerId },
    reason,
  );
}

export async function searchManagerBookings(managerId, query) {
  return listManagerBookings(managerId, query);
}

export async function getManagerBooking(managerId, bookingId) {
  const booking = await findManagerBooking(managerId, bookingId);
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
  return booking;
}

export async function searchManagerEvents(managerId, query) {
  return listManagerEvents(managerId, query);
}

function assertBookingOwnedByManager(booking) {
  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "The booking was not found.");
  }
}

export async function decideManagerBooking(
  managerId,
  bookingId,
  { decision, reason },
) {
  const current = await findManagerBookingForUpdate(managerId, bookingId);
  assertBookingOwnedByManager(current);
  if (current.bookingStatus !== "Pending") {
    throw new AppError(
      409,
      "INVALID_BOOKING_TRANSITION",
      "Only Pending bookings can be accepted or rejected.",
    );
  }

  return withBookingTransaction(async (session) => {
    const now = new Date();
    const updated = await transitionPendingManagerBooking(
      managerId,
      bookingId,
      { decision, reason, now },
      session,
    );
    if (!updated) {
      const latest = await findManagerBookingForUpdate(
        managerId,
        bookingId,
        session,
      );
      assertBookingOwnedByManager(latest);
      throw new AppError(
        409,
        "INVALID_BOOKING_TRANSITION",
        "This booking request has already been processed.",
      );
    }

    const accepted = decision === "accept";
    await createNotificationEvent(
      {
        userId: updated.customerId,
        type: accepted ? "BOOKING_ACCEPTED" : "BOOKING_REJECTED",
        title: accepted ? "Booking accepted" : "Booking update",
        message: accepted
          ? `Your ${updated.packageSnapshot.name} booking has been accepted.`
          : `Your ${updated.packageSnapshot.name} booking was not accepted.`,
        bookingId: String(updated._id),
      },
      session,
    );
    return serializeBooking(updated);
  });
}

const expectedPreviousStatus = {
  Preparation: "Confirmed",
  "In Progress": "Preparation",
  Completed: "In Progress",
};

const eventNotification = {
  Preparation: {
    type: "EVENT_PREPARATION",
    title: "Event preparation started",
    message: (name) => `Preparation has started for your ${name} event.`,
  },
  "In Progress": {
    type: "EVENT_IN_PROGRESS",
    title: "Your event is in progress",
    message: (name) => `Your ${name} event is now in progress.`,
  },
  Completed: {
    type: "EVENT_COMPLETED",
    title: "Event completed",
    message: (name) =>
      `Your ${name} event has been completed. The booking is eligible for payment.`,
  },
};

export async function progressManagerBooking(
  managerId,
  bookingId,
  nextStatus,
) {
  const current = await findManagerBookingForUpdate(managerId, bookingId);
  assertBookingOwnedByManager(current);
  const previousStatus = expectedPreviousStatus[nextStatus];
  if (current.bookingStatus !== previousStatus) {
    throw new AppError(
      409,
      "INVALID_EVENT_TRANSITION",
      `A booking in ${current.bookingStatus} cannot move to ${nextStatus}.`,
    );
  }

  return withBookingTransaction(async (session) => {
    const now = new Date();
    const updated = await transitionManagerBookingEvent(
      managerId,
      bookingId,
      { from: previousStatus, to: nextStatus, now },
      session,
    );
    if (!updated) {
      const latest = await findManagerBookingForUpdate(
        managerId,
        bookingId,
        session,
      );
      assertBookingOwnedByManager(latest);
      throw new AppError(
        409,
        "INVALID_EVENT_TRANSITION",
        "The event status changed before this update could be applied.",
      );
    }

    const notification = eventNotification[nextStatus];
    await createNotificationEvent(
      {
        userId: updated.customerId,
        type: notification.type,
        title: notification.title,
        message: notification.message(updated.packageSnapshot.name),
        bookingId: String(updated._id),
      },
      session,
    );
    return serializeBooking(updated);
  });
}
