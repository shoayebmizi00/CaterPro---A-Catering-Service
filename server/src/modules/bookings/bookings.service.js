import { Decimal128 } from "mongodb";
import { AppError } from "../../utils/app-error.js";
import { toObjectId } from "../../utils/object-id.js";
import {
  cancelPendingCustomerBooking,
  findBookingPackage,
  findCustomerBooking,
  insertBooking,
  listCustomerBookings,
  lockBookablePackage,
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
    return insertBooking(booking, session);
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
  const result = await cancelPendingCustomerBooking(
    customerId,
    bookingId,
    reason,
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
  return result.booking;
}
