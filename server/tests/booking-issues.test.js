import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cancelBookingByAdmin: vi.fn(),
  createBookingIssueReport: vi.fn(),
  createNotificationEvent: vi.fn(),
  findAdminBookingById: vi.fn(),
  recordAdminAudit: vi.fn(),
  resolveBookingIssue: vi.fn(),
  serializeBooking: vi.fn((booking) => booking),
}));

vi.mock("../src/modules/bookings/bookings.repository.js", () => ({
  cancelPendingCustomerBooking: vi.fn(),
  createBookingIssueReport: mocks.createBookingIssueReport,
  findBookingPackage: vi.fn(),
  findCustomerBooking: vi.fn(),
  findManagerBooking: vi.fn(),
  findManagerBookingForUpdate: vi.fn(),
  insertBooking: vi.fn(),
  listCustomerBookings: vi.fn(),
  listManagerBookings: vi.fn(),
  listManagerEvents: vi.fn(),
  lockBookablePackage: vi.fn(),
  serializeBooking: mocks.serializeBooking,
  transitionManagerBookingEvent: vi.fn(),
  transitionPendingManagerBooking: vi.fn(),
  withBookingTransaction: vi.fn(),
}));
vi.mock("../src/modules/bookings/admin-bookings.repository.js", () => ({
  cancelBookingByAdmin: mocks.cancelBookingByAdmin,
  findAdminBookingById: mocks.findAdminBookingById,
  listAdminBookings: vi.fn(),
  resolveBookingIssue: mocks.resolveBookingIssue,
}));
vi.mock("../src/services/notifications.js", () => ({
  createNotificationEvent: mocks.createNotificationEvent,
}));
vi.mock("../src/modules/admin/audit.repository.js", () => ({
  recordAdminAudit: mocks.recordAdminAudit,
}));

const { reportCustomerBookingIssue, reportManagerBookingIssue } =
  await import("../src/modules/bookings/bookings.service.js");
const { cancelAdminBooking, resolveAdminBookingIssue } = await import(
  "../src/modules/bookings/admin-bookings.service.js"
);

const bookingId = "66f000000000000000000004";
const managerId = "66f000000000000000000003";
const customerId = "66f000000000000000000002";

const openIssueBooking = {
  id: bookingId,
  packageSnapshot: { name: "Garden Feast" },
  issueReport: { status: "Open" },
};

const adminBooking = (overrides = {}) => ({
  id: bookingId,
  bookingStatus: "Confirmed",
  paymentStatus: "Unpaid",
  packageSnapshot: { name: "Garden Feast" },
  customer: { id: customerId },
  manager: { id: managerId },
  issueReport: {
    status: "Open",
    reason: "Venue address was wrong in the confirmation.",
    reportedByRole: "customer",
    reportedAt: "2026-12-30T10:00:00.000Z",
    resolutionNote: null,
    resolvedAt: null,
  },
  ...overrides,
});

describe("booking issue reporting", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.serializeBooking.mockImplementation((booking) => booking);
    mocks.createNotificationEvent.mockResolvedValue({ id: "notification-1" });
    mocks.recordAdminAudit.mockResolvedValue(undefined);
  });

  it("records a customer issue report for the owned booking and notifies admins", async () => {
    mocks.createBookingIssueReport.mockResolvedValue({
      booking: openIssueBooking,
      alreadyOpen: false,
    });

    const result = await reportCustomerBookingIssue(
      customerId,
      bookingId,
      "Venue address was wrong in the confirmation.",
    );

    expect(result).toBe(openIssueBooking);
    expect(mocks.createBookingIssueReport).toHaveBeenCalledWith(
      { _id: expect.any(Object), customerId },
      {
        reason: "Venue address was wrong in the confirmation.",
        reportedByRole: "customer",
        reportedByUserId: customerId,
      },
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientRole: "admin",
        type: "BOOKING_ISSUE_REPORTED",
        relatedResource: { type: "booking", id: bookingId },
        dedupeKey: expect.stringContaining(`BOOKING_ISSUE_REPORTED:${bookingId}:`),
      }),
    );
  });

  it("records a manager issue report scoped to the manager's own booking", async () => {
    mocks.createBookingIssueReport.mockResolvedValue({
      booking: openIssueBooking,
      alreadyOpen: false,
    });

    await reportManagerBookingIssue(
      managerId,
      bookingId,
      "Customer requested a menu item that is not included.",
    );

    expect(mocks.createBookingIssueReport).toHaveBeenCalledWith(
      { _id: expect.any(Object), managerId },
      {
        reason: "Customer requested a menu item that is not included.",
        reportedByRole: "manager",
        reportedByUserId: managerId,
      },
    );
  });

  it("rejects duplicate open reports and missing bookings", async () => {
    mocks.createBookingIssueReport.mockResolvedValueOnce({
      booking: openIssueBooking,
      alreadyOpen: true,
    });
    await expect(
      reportCustomerBookingIssue(
        customerId,
        bookingId,
        "Another issue with this booking.",
      ),
    ).rejects.toMatchObject({ code: "BOOKING_ISSUE_ALREADY_OPEN" });
    expect(mocks.createNotificationEvent).not.toHaveBeenCalled();

    mocks.createBookingIssueReport.mockResolvedValueOnce(null);
    await expect(
      reportCustomerBookingIssue(
        customerId,
        bookingId,
        "Another issue with this booking.",
      ),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_FOUND" });
  });
});

describe("admin booking issue moderation", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.serializeBooking.mockImplementation((booking) => booking);
    mocks.createNotificationEvent.mockResolvedValue({ id: "notification-1" });
    mocks.recordAdminAudit.mockResolvedValue(undefined);
  });

  it("resolves an open issue, records the audit entry, and notifies the reporter", async () => {
    mocks.findAdminBookingById.mockResolvedValue(adminBooking());
    mocks.resolveBookingIssue.mockResolvedValue({
      _id: bookingId,
      issueReport: {
        status: "Resolved",
        reportedByUserId: customerId,
      },
    });

    const updated = await resolveAdminBookingIssue(
      "admin-1",
      bookingId,
      {
        status: "Resolved",
        resolutionNote: "Confirmed the correct venue address with the customer.",
      },
    );

    expect(updated).toEqual(adminBooking());
    expect(mocks.resolveBookingIssue).toHaveBeenCalledWith(bookingId, {
      status: "Resolved",
      resolutionNote: "Confirmed the correct venue address with the customer.",
      resolvedByUserId: "admin-1",
    });
    expect(mocks.recordAdminAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "admin-1",
        action: "BOOKING_ISSUE_RESOLVED",
        resourceType: "booking",
        resourceId: bookingId,
        details: expect.objectContaining({ status: "Resolved" }),
      }),
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: customerId,
        type: "BOOKING_ISSUE_RESOLVED",
        relatedResource: { type: "booking", id: bookingId },
      }),
    );
  });

  it("rejects resolving a booking that has no open issue", async () => {
    mocks.findAdminBookingById.mockResolvedValue(
      adminBooking({ issueReport: null }),
    );
    await expect(
      resolveAdminBookingIssue("admin-1", bookingId, {
        status: "Resolved",
        resolutionNote: "No issue was found during review.",
      }),
    ).rejects.toMatchObject({ code: "BOOKING_ISSUE_NOT_OPEN" });
  });

  it("cancels an active unpaid booking and notifies the customer and manager", async () => {
    mocks.findAdminBookingById.mockResolvedValue(adminBooking());
    mocks.cancelBookingByAdmin.mockResolvedValue({ _id: bookingId });

    await cancelAdminBooking(
      "admin-1",
      bookingId,
      "Confirmed fraudulent payment instructions were sent to the customer.",
    );

    expect(mocks.cancelBookingByAdmin).toHaveBeenCalledWith(
      bookingId,
      "Confirmed",
      "admin-1",
      "Confirmed fraudulent payment instructions were sent to the customer.",
    );
    expect(mocks.recordAdminAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "admin-1",
        action: "BOOKING_CANCELLED_BY_ADMIN",
        details: expect.objectContaining({ previousStatus: "Confirmed" }),
      }),
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledTimes(2);
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: customerId,
        type: "BOOKING_CANCELLED",
      }),
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: managerId,
        type: "BOOKING_CANCELLED",
      }),
    );
  });

  it("blocks cancelling paid, completed, or concurrently changed bookings", async () => {
    mocks.findAdminBookingById.mockResolvedValueOnce(
      adminBooking({ bookingStatus: "Completed", paymentStatus: "Paid" }),
    );
    await expect(
      cancelAdminBooking(
        "admin-1",
        bookingId,
        "Confirmed fraudulent payment instructions were sent.",
      ),
    ).rejects.toMatchObject({ code: "BOOKING_ALREADY_PAID" });

    mocks.findAdminBookingById.mockResolvedValueOnce(
      adminBooking({ bookingStatus: "Completed", paymentStatus: "Unpaid" }),
    );
    await expect(
      cancelAdminBooking(
        "admin-1",
        bookingId,
        "Confirmed fraudulent payment instructions were sent.",
      ),
    ).rejects.toMatchObject({ code: "BOOKING_NOT_CANCELLABLE" });

    mocks.findAdminBookingById.mockResolvedValue(adminBooking());
    mocks.cancelBookingByAdmin.mockResolvedValue(null);
    await expect(
      cancelAdminBooking(
        "admin-1",
        bookingId,
        "Confirmed fraudulent payment instructions were sent.",
      ),
    ).rejects.toMatchObject({ code: "BOOKING_CHANGED" });
  });
});
