import { Decimal128 } from "mongodb";
import { beforeEach, describe, expect, it, vi } from "vitest";

const bookingRepoMocks = vi.hoisted(() => ({
  cancelPendingCustomerBooking: vi.fn(),
  findBookingPackage: vi.fn(),
  findCustomerBooking: vi.fn(),
  findManagerBooking: vi.fn(),
  findManagerBookingForUpdate: vi.fn(),
  insertBooking: vi.fn(),
  listCustomerBookings: vi.fn(),
  listManagerBookings: vi.fn(),
  listManagerEvents: vi.fn(),
  lockBookablePackage: vi.fn(),
  serializeBooking: vi.fn((booking) => booking),
  transitionManagerBookingEvent: vi.fn(),
  transitionPendingManagerBooking: vi.fn(),
  withBookingTransaction: vi.fn(),
}));

const notificationMocks = vi.hoisted(() => ({
  createNotificationEvent: vi.fn(),
}));

vi.mock("../src/modules/bookings/bookings.repository.js", () => bookingRepoMocks);
vi.mock("../src/services/notifications.js", () => notificationMocks);

const {
  cancelCustomerBooking,
  createCustomerBooking,
  decideManagerBooking,
  progressManagerBooking,
} = await import("../src/modules/bookings/bookings.service.js");
const { createPaymentOutcomeNotifications } = await import(
  "../src/modules/payments/payment-notifications.js"
);
const {
  amountString,
  failedPaymentStatuses,
  isStatus,
  isVerifiedPaid,
  monthWindow,
  paymentSummaryStages,
  pendingPaymentStatuses,
  refundedPaymentStatuses,
  verifiedPaidMatch,
} = await import("../src/modules/analytics/payment-metrics.js");
const { requireOwnership, requireRole } = await import(
  "../src/middlewares/authorization.js"
);

const PACKAGE_ID = "66f000000000000000000010";
const MANAGER_ID = "66f000000000000000000020";
const CUSTOMER_ID = "66f000000000000000000030";
const BOOKING_ID = "66f000000000000000000040";
const PAYMENT_ID = "66f000000000000000000050";

function futureIso(days = 5) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function makeInput(overrides = {}) {
  return {
    packageId: PACKAGE_ID,
    eventType: "Corporate Gala",
    eventDate: futureIso(),
    eventLocation: {
      venueName: "Grand Ballroom",
      addressLine: "42 Gulshan Avenue",
      city: "Dhaka",
      postalCode: "1212",
      country: "Bangladesh",
    },
    guestCount: 50,
    specialInstructions: "",
    ...overrides,
  };
}

function makeContext({
  pricePerPerson = "1234.56",
  currency = "BDT",
  minGuestCount = 10,
  maxGuestCount = 500,
  publicationStatus = "published",
  isActive = true,
  categoryActive = true,
  managerRole = "manager",
  managerStatus = "active",
  menuItems = [
    {
      name: "Biryani",
      description: "Slow-cooked spiced rice.",
      category: "Main",
      isVegetarian: false,
      isIncluded: true,
      sortOrder: 1,
    },
    {
      name: "Salad",
      description: "Seasonal greens.",
      category: "Appetizer",
      isVegetarian: true,
      isIncluded: true,
      sortOrder: 0,
    },
  ],
} = {}) {
  return {
    packageDocument: {
      _id: PACKAGE_ID,
      managerId: MANAGER_ID,
      name: "Royal Gala Feast",
      slug: "royal-gala-feast",
      description: "Premium catering for corporate events.",
      images: [
        {
          url: "https://images.example.test/b.jpg",
          publicId: "caterpro/b",
          width: 800,
          height: 600,
          sortOrder: 2,
        },
        {
          url: "https://images.example.test/a.jpg",
          publicId: "caterpro/a",
          width: 1200,
          height: 800,
          sortOrder: 0,
        },
      ],
      pricePerPerson: Decimal128.fromString(pricePerPerson),
      currency,
      minGuestCount,
      maxGuestCount,
      menuItems,
      publicationStatus,
      isActive,
    },
    category: categoryActive === null ? null : { name: "Corporate", isActive: categoryActive },
    manager: managerStatus === null ? null : { role: managerRole, status: managerStatus },
  };
}

function makeBooking(status, paymentStatus = "Unpaid") {
  return {
    _id: BOOKING_ID,
    customerId: CUSTOMER_ID,
    managerId: MANAGER_ID,
    packageSnapshot: { name: "Royal Gala Feast" },
    bookingStatus: status,
    paymentStatus,
    eventProgress: {
      confirmedAt: status === "Confirmed" ? new Date() : null,
      preparationAt: status === "Preparation" ? new Date() : null,
      inProgressAt: status === "In Progress" ? new Date() : null,
      completedAt: status === "Completed" ? new Date() : null,
      rejectedAt: status === "Rejected" ? new Date() : null,
    },
  };
}

describe("QA unit tests: price calculations and snapshot immutability", () => {
  beforeEach(() => {
    for (const fn of Object.values(bookingRepoMocks)) fn.mockReset();
    notificationMocks.createNotificationEvent.mockReset();
    bookingRepoMocks.serializeBooking.mockImplementation((b) => b);
    bookingRepoMocks.withBookingTransaction.mockImplementation((op) =>
      op({ session: "qa-session" }),
    );
    bookingRepoMocks.lockBookablePackage.mockResolvedValue(true);
    bookingRepoMocks.insertBooking.mockImplementation(async (doc) => ({
      ...doc,
      id: BOOKING_ID,
    }));
  });

  it("computes fractional BDT totals with exact integer minor-unit arithmetic", async () => {
    bookingRepoMocks.findBookingPackage.mockResolvedValue(
      makeContext({ pricePerPerson: "1234.56" }),
    );

    const created = await createCustomerBooking(
      CUSTOMER_ID,
      makeInput({ guestCount: 37 }),
    );

    // 1234.56 * 37 = 45678.72 (no floating-point drift like 45678.719999999994)
    expect(created.pricePerPersonSnapshot.toString()).toBe("1234.56");
    expect(created.totalAmount.toString()).toBe("45678.72");
    expect(created.currency).toBe("BDT");
    expect(created.bookingStatus).toBe("Pending");
    expect(created.paymentStatus).toBe("Unpaid");
    expect(created.paymentEligibleAt).toBeNull();
  });

  it("handles whole-number BDT prices and single-decimal prices consistently", async () => {
    bookingRepoMocks.findBookingPackage.mockResolvedValue(
      makeContext({ pricePerPerson: "1500.5" }),
    );
    const created = await createCustomerBooking(
      CUSTOMER_ID,
      makeInput({ guestCount: 11 }),
    );
    expect(created.pricePerPersonSnapshot.toString()).toBe("1500.50");
    expect(created.totalAmount.toString()).toBe("16505.50");
  });

  it("rejects zero, negative, and malformed package prices", async () => {
    for (const badPrice of ["0.00", "-100.00", "12.345", "NaN", "1000000000000.00"]) {
      bookingRepoMocks.findBookingPackage.mockResolvedValue(
        makeContext({ pricePerPerson: badPrice }),
      );
      await expect(
        createCustomerBooking(CUSTOMER_ID, makeInput()),
        `price=${badPrice}`,
      ).rejects.toMatchObject({
        statusCode: 500,
        code: "PACKAGE_PRICE_INVALID",
      });
    }
  });

  it("rejects totals exceeding JavaScript safe minor-unit range", async () => {
    bookingRepoMocks.findBookingPackage.mockResolvedValue(
      makeContext({
        pricePerPerson: "999999999999.99",
        maxGuestCount: 100000,
      }),
    );

    await expect(
      createCustomerBooking(CUSTOMER_ID, makeInput({ guestCount: 100 })),
    ).rejects.toMatchObject({
      statusCode: 422,
      code: "BOOKING_AMOUNT_OUT_OF_RANGE",
    });
  });

  it("rejects unsupported package currencies", async () => {
    bookingRepoMocks.findBookingPackage.mockResolvedValue(
      makeContext({ currency: "USD" }),
    );
    await expect(
      createCustomerBooking(CUSTOMER_ID, makeInput()),
    ).rejects.toMatchObject({
      statusCode: 500,
      code: "PACKAGE_CURRENCY_INVALID",
    });
  });

  it("enforces min and max guest count boundaries", async () => {
    bookingRepoMocks.findBookingPackage.mockResolvedValue(
      makeContext({ minGuestCount: 25, maxGuestCount: 100 }),
    );

    await expect(
      createCustomerBooking(CUSTOMER_ID, makeInput({ guestCount: 24 })),
    ).rejects.toMatchObject({ statusCode: 422, code: "GUEST_COUNT_OUT_OF_RANGE" });
    await expect(
      createCustomerBooking(CUSTOMER_ID, makeInput({ guestCount: 101 })),
    ).rejects.toMatchObject({ statusCode: 422, code: "GUEST_COUNT_OUT_OF_RANGE" });

    const exactMin = await createCustomerBooking(
      CUSTOMER_ID,
      makeInput({ guestCount: 25 }),
    );
    expect(exactMin.guestCount).toBe(25);
  });

  it("rejects past and non-bookable packages (draft, archived, inactive category, inactive manager)", async () => {
    await expect(
      createCustomerBooking(
        CUSTOMER_ID,
        makeInput({ eventDate: "2020-01-01T10:00:00.000Z" }),
      ),
    ).rejects.toMatchObject({ statusCode: 400, code: "INVALID_EVENT_DATE" });

    const unbookableCases = [
      [{ publicationStatus: "draft" }, "PACKAGE_NOT_BOOKABLE"],
      [{ publicationStatus: "archived" }, "PACKAGE_NOT_BOOKABLE"],
      [{ isActive: false }, "PACKAGE_NOT_BOOKABLE"],
      [{ categoryActive: false }, "PACKAGE_NOT_BOOKABLE"],
      [{ categoryActive: null }, "PACKAGE_NOT_BOOKABLE"],
      [{ managerStatus: "inactive" }, "MANAGER_INACTIVE"],
      [{ managerRole: "customer" }, "MANAGER_INACTIVE"],
      [{ managerStatus: null }, "MANAGER_INACTIVE"],
    ];

    for (const [override, expectedCode] of unbookableCases) {
      bookingRepoMocks.findBookingPackage.mockResolvedValue(makeContext(override));
      await expect(
        createCustomerBooking(CUSTOMER_ID, makeInput()),
        JSON.stringify(override),
      ).rejects.toMatchObject({ statusCode: 422, code: expectedCode });
    }
  });

  it("snapshots menu and images sorted by sortOrder and isolated from later mutation", async () => {
    const context = makeContext();
    bookingRepoMocks.findBookingPackage.mockResolvedValue(context);

    const created = await createCustomerBooking(CUSTOMER_ID, makeInput());
    expect(created.menuSnapshot.map((item) => item.name)).toEqual([
      "Salad",
      "Biryani",
    ]);
    expect(created.packageSnapshot.images.map((img) => img.publicId)).toEqual([
      "caterpro/a",
      "caterpro/b",
    ]);

    context.packageDocument.name = "Mutated Package Name";
    context.packageDocument.menuItems[0].name = "Mutated Item";
    expect(created.packageSnapshot.name).toBe("Royal Gala Feast");
    expect(created.menuSnapshot.map((item) => item.name)).toEqual([
      "Salad",
      "Biryani",
    ]);
  });

  it("aborts booking creation if the atomic bookable lock fails", async () => {
    bookingRepoMocks.findBookingPackage.mockResolvedValue(makeContext());
    bookingRepoMocks.lockBookablePackage.mockResolvedValue(false);

    await expect(
      createCustomerBooking(CUSTOMER_ID, makeInput()),
    ).rejects.toMatchObject({ statusCode: 422, code: "PACKAGE_NOT_BOOKABLE" });
    expect(bookingRepoMocks.insertBooking).not.toHaveBeenCalled();
    expect(notificationMocks.createNotificationEvent).not.toHaveBeenCalled();
  });
});

describe("QA unit tests: booking transitions and payment eligibility", () => {
  beforeEach(() => {
    for (const fn of Object.values(bookingRepoMocks)) fn.mockReset();
    notificationMocks.createNotificationEvent.mockReset();
    bookingRepoMocks.serializeBooking.mockImplementation((b) => b);
    bookingRepoMocks.withBookingTransaction.mockImplementation((op) =>
      op({ session: "qa-session" }),
    );
  });

  const invalidEventMatrix = [
    ["Pending", "Preparation"],
    ["Pending", "In Progress"],
    ["Pending", "Completed"],
    ["Confirmed", "In Progress"],
    ["Confirmed", "Completed"],
    ["Preparation", "Completed"],
    ["In Progress", "Preparation"],
    ["Completed", "In Progress"],
    ["Completed", "Preparation"],
    ["Completed", "Completed"],
    ["Rejected", "Preparation"],
    ["Rejected", "In Progress"],
    ["Rejected", "Completed"],
    ["Cancelled", "Preparation"],
    ["Cancelled", "In Progress"],
    ["Cancelled", "Completed"],
  ];

  it.each(invalidEventMatrix)(
    "blocks illegal event transition %s -> %s",
    async (currentStatus, targetStatus) => {
      bookingRepoMocks.findManagerBookingForUpdate.mockResolvedValue(
        makeBooking(currentStatus),
      );

      await expect(
        progressManagerBooking(MANAGER_ID, BOOKING_ID, targetStatus),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: "INVALID_EVENT_TRANSITION",
      });
      expect(bookingRepoMocks.transitionManagerBookingEvent).not.toHaveBeenCalled();
    },
  );

  it.each(["Confirmed", "Preparation", "In Progress", "Completed", "Rejected", "Cancelled"])(
    "blocks manager accept/reject decision when booking is %s",
    async (status) => {
      bookingRepoMocks.findManagerBookingForUpdate.mockResolvedValue(
        makeBooking(status),
      );

      await expect(
        decideManagerBooking(MANAGER_ID, BOOKING_ID, { decision: "accept" }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: "INVALID_BOOKING_TRANSITION",
      });
    },
  );

  it("blocks cancellation for non-Pending bookings", async () => {
    bookingRepoMocks.cancelPendingCustomerBooking.mockResolvedValue({
      cancelled: false,
      booking: makeBooking("Confirmed"),
    });

    await expect(
      cancelCustomerBooking(CUSTOMER_ID, BOOKING_ID, "Changed mind"),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: "BOOKING_NOT_CANCELLABLE",
    });
    expect(notificationMocks.createNotificationEvent).not.toHaveBeenCalled();
  });

  it("keeps paymentStatus Unpaid when completing an event and emits payment-eligible notification", async () => {
    bookingRepoMocks.findManagerBookingForUpdate.mockResolvedValue(
      makeBooking("In Progress"),
    );
    bookingRepoMocks.transitionManagerBookingEvent.mockResolvedValue({
      ...makeBooking("Completed", "Unpaid"),
      paymentEligibleAt: new Date("2026-12-19T12:00:00.000Z"),
    });

    const result = await progressManagerBooking(
      MANAGER_ID,
      BOOKING_ID,
      "Completed",
    );

    expect(result.bookingStatus).toBe("Completed");
    expect(result.paymentStatus).toBe("Unpaid");
    expect(notificationMocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: CUSTOMER_ID,
        type: "EVENT_COMPLETED",
        message: expect.stringContaining("eligible for payment"),
      }),
      { session: "qa-session" },
    );
  });

  it("returns 409 when a concurrent transition wins the optimistic race", async () => {
    bookingRepoMocks.findManagerBookingForUpdate
      .mockResolvedValueOnce(makeBooking("Pending"))
      .mockResolvedValueOnce(makeBooking("Confirmed"));
    bookingRepoMocks.transitionPendingManagerBooking.mockResolvedValue(null);

    await expect(
      decideManagerBooking(MANAGER_ID, BOOKING_ID, { decision: "accept" }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: "INVALID_BOOKING_TRANSITION",
    });
  });
});

describe("QA unit tests: payment verification & analytics calculation rules", () => {
  it("requires BOTH Paid status AND verification.verified === true for revenue", () => {
    expect(verifiedPaidMatch()).toEqual({
      paymentStatus: "Paid",
      "verification.verified": true,
    });
    expect(isVerifiedPaid()).toEqual({
      $and: [
        { $eq: ["$paymentStatus", "Paid"] },
        { $eq: ["$verification.verified", true] },
      ],
    });
  });

  it("categorizes pending, failed, and refunded payment statuses cleanly", () => {
    expect(pendingPaymentStatuses).toEqual([
      "Initiated",
      "PendingVerification",
    ]);
    expect(failedPaymentStatuses).toEqual(["Failed", "Cancelled", "Expired"]);
    expect(refundedPaymentStatuses).toEqual(["Refunded"]);
    expect(isStatus(["Refunded"])).toEqual({
      $in: ["$paymentStatus", ["Refunded"]],
    });
  });

  it("builds paymentSummaryStages with exact netRevenueReceived = gross - refunded", () => {
    const [groupStage, projectStage] = paymentSummaryStages();
    expect(groupStage.$group.receivedAmount.$sum.$cond[0]).toEqual(
      isVerifiedPaid(),
    );
    expect(groupStage.$group.grossAmount.$sum.$add).toHaveLength(2);
    expect(projectStage.$project.netRevenueReceived).toEqual({
      $subtract: ["$grossAmount", "$refundedAmount"],
    });
  });

  it("computes deterministic 12-month inclusive UTC windows and decimal formatting", () => {
    const windowStart = monthWindow(new Date("2026-12-19T18:30:00.000Z"));
    expect(windowStart.toISOString()).toBe("2026-01-01T00:00:00.000Z");

    const crossYear = monthWindow(new Date("2026-03-10T00:00:00.000Z"));
    expect(crossYear.toISOString()).toBe("2025-04-01T00:00:00.000Z");

    expect(amountString(Decimal128.fromString("12500.50"))).toBe("12500.50");
    expect(amountString(null)).toBe("0.00");
    expect(amountString(undefined)).toBe("0.00");
  });
});

describe("QA unit tests: notification creation for payment outcomes", () => {
  beforeEach(() => {
    notificationMocks.createNotificationEvent.mockReset();
    notificationMocks.createNotificationEvent.mockImplementation(
      async (payload) => ({ ...payload, id: "notif-1" }),
    );
  });

  it("notifies customer, manager, and admin on verified Paid outcome", async () => {
    const session = { id: "pay-session" };
    const result = await createPaymentOutcomeNotifications(
      {
        paymentId: PAYMENT_ID,
        customerId: CUSTOMER_ID,
        managerId: MANAGER_ID,
        paymentStatus: "Paid",
        amount: "50000.00",
        currency: "BDT",
        packageName: "Royal Gala Feast",
      },
      session,
    );

    expect(result).toHaveLength(3);
    expect(notificationMocks.createNotificationEvent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        userId: CUSTOMER_ID,
        type: "PAYMENT_SUCCESSFUL",
        paymentId: PAYMENT_ID,
      }),
      session,
    );
    expect(notificationMocks.createNotificationEvent).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        userId: MANAGER_ID,
        type: "PAYMENT_RECEIVED",
        paymentId: PAYMENT_ID,
      }),
      session,
    );
    expect(notificationMocks.createNotificationEvent).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        recipientRole: "admin",
        type: "PAYMENT_RECEIVED",
        paymentId: PAYMENT_ID,
      }),
      session,
    );
  });

  it("notifies only customer and admin on Failed outcome (never manager)", async () => {
    const result = await createPaymentOutcomeNotifications({
      paymentId: PAYMENT_ID,
      customerId: CUSTOMER_ID,
      managerId: MANAGER_ID,
      paymentStatus: "Failed",
      amount: "50000.00",
      currency: "BDT",
      packageName: "Royal Gala Feast",
    });

    expect(result).toHaveLength(2);
    expect(notificationMocks.createNotificationEvent.mock.calls[0][0].type).toBe(
      "PAYMENT_FAILED",
    );
    expect(
      notificationMocks.createNotificationEvent.mock.calls[1][0].recipientRole,
    ).toBe("admin");
  });

  it("emits zero notifications for intermediate or unverified payment states", async () => {
    for (const status of ["Initiated", "PendingVerification", "Cancelled", "Expired", "Unpaid"]) {
      const result = await createPaymentOutcomeNotifications({
        paymentId: PAYMENT_ID,
        customerId: CUSTOMER_ID,
        managerId: MANAGER_ID,
        paymentStatus: status,
      });
      expect(result).toEqual([]);
    }
    expect(notificationMocks.createNotificationEvent).not.toHaveBeenCalled();
  });
});

describe("QA unit tests: role permissions and ownership middleware", () => {
  function runMiddleware(middleware, req) {
    return new Promise((resolve) => {
      middleware(req, {}, (err) => resolve(err ?? null));
    });
  }

  it("rejects unauthenticated requests with 401 in requireRole and requireOwnership", async () => {
    const roleErr = await runMiddleware(requireRole("admin"), {});
    expect(roleErr).toMatchObject({ statusCode: 401, code: "UNAUTHENTICATED" });

    const ownErr = await runMiddleware(
      requireOwnership({
        loadResource: async () => ({ ownerId: "u1" }),
        getOwnerId: (r) => r.ownerId,
      }),
      { params: { id: "r1" } },
    );
    expect(ownErr).toMatchObject({ statusCode: 401, code: "UNAUTHENTICATED" });
  });

  it("returns 404 when owned resource does not exist and 403 for foreign owner", async () => {
    const missingErr = await runMiddleware(
      requireOwnership({
        loadResource: async () => null,
        getOwnerId: (r) => r.ownerId,
      }),
      { authenticatedUser: { id: "u1" }, params: { id: "missing" } },
    );
    expect(missingErr).toMatchObject({
      statusCode: 404,
      code: "RESOURCE_NOT_FOUND",
    });

    const foreignErr = await runMiddleware(
      requireOwnership({
        loadResource: async () => ({ ownerId: "u2" }),
        getOwnerId: (r) => r.ownerId,
      }),
      { authenticatedUser: { id: "u1" }, params: { id: "foreign" } },
    );
    expect(foreignErr).toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("attaches resource to request when authenticated user owns it", async () => {
    const req = { authenticatedUser: { id: "u1" }, params: { id: "mine" } };
    const resource = { id: "mine", ownerId: "u1" };
    const err = await runMiddleware(
      requireOwnership({
        loadResource: async () => resource,
        getOwnerId: (r) => r.ownerId,
        resourceKey: "booking",
      }),
      req,
    );
    expect(err).toBeNull();
    expect(req.booking).toBe(resource);
  });
});
