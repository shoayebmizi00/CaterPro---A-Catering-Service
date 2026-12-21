import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { notFoundHandler } from "../src/middlewares/not-found.js";

const harness = vi.hoisted(() => ({
  users: new Map(),
  createToken: null,
  bookingRepo: {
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
    serializeBooking: vi.fn((b) => b),
    transitionManagerBookingEvent: vi.fn(),
    transitionPendingManagerBooking: vi.fn(),
    withBookingTransaction: vi.fn(),
  },
  packagesRepo: {
    archiveManagerPackage: vi.fn(),
    findActiveCategory: vi.fn(),
    findAdminPackageById: vi.fn(),
    findManagerPackage: vi.fn(),
    findManagerPackageBySlug: vi.fn(),
    findPublishedPackageById: vi.fn(),
    insertPackage: vi.fn(),
    isImageReferencedByManager: vi.fn(),
    listActiveCategories: vi.fn(),
    listAdminPackages: vi.fn(),
    listFeaturedPackages: vi.fn(),
    listManagerPackages: vi.fn(),
    listPublishedPackages: vi.fn(),
    updateManagerPackage: vi.fn(),
    updatePackageStatusByAdmin: vi.fn(),
    updatePackageStatusByManager: vi.fn(),
  },
  notificationsRepo: {
    deleteUserNotification: vi.fn(),
    getUnreadNotificationCount: vi.fn(),
    listUserNotifications: vi.fn(),
    markAllUserNotificationsRead: vi.fn(),
    markUserNotificationRead: vi.fn(),
  },
  paymentsRepo: {
    listCustomerPayments: vi.fn(),
  },
  managerPaymentsRepo: {
    listManagerPayments: vi.fn(),
  },
}));

vi.mock("../src/middlewares/authentication.js", async (importOriginal) => {
  const actual = await importOriginal();
  const { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } =
    await import("jose");
  const { env } = await import("../src/config/env.js");

  const keyPair = await generateKeyPair("EdDSA");
  const publicJwk = await exportJWK(keyPair.publicKey);
  const jwks = createLocalJWKSet({
    keys: [{ ...publicJwk, kid: "qa-sec-key", alg: "EdDSA", use: "sig" }],
  });

  harness.createToken = async (
    subject,
    {
      expiration = "5m",
      tokenUse = "caterpro-api",
      issuer = env.JWT_ISSUER,
      audience = env.JWT_AUDIENCE,
    } = {},
  ) =>
    new SignJWT({ tokenUse })
      .setProtectedHeader({ alg: "EdDSA", kid: "qa-sec-key" })
      .setIssuedAt()
      .setIssuer(issuer)
      .setAudience(audience)
      .setSubject(subject)
      .setExpirationTime(expiration)
      .sign(keyPair.privateKey);

  const requireAuth = actual.createRequireAuth({
    jwks,
    loadUser: async (id) => harness.users.get(id) ?? null,
  });

  return { ...actual, requireAuth };
});

vi.mock(
  "../src/modules/bookings/bookings.repository.js",
  () => harness.bookingRepo,
);
vi.mock(
  "../src/modules/packages/packages.repository.js",
  () => harness.packagesRepo,
);
vi.mock(
  "../src/modules/notifications/notifications.repository.js",
  () => harness.notificationsRepo,
);
vi.mock(
  "../src/modules/payments/payments.repository.js",
  () => harness.paymentsRepo,
);
vi.mock(
  "../src/modules/payments/manager-payments.repository.js",
  () => harness.managerPaymentsRepo,
);

const { apiRouter } = await import("../src/routes/index.js");

const app = express();
app.use(express.json());
app.use("/api/v1", apiRouter);
app.use(notFoundHandler);
app.use(errorHandler);

const VALID_ID = "66f000000000000000000001";
const OTHER_ID = "66f000000000000000000002";

const CUSTOMER_A = {
  _id: "cust-a",
  name: "Customer A",
  email: "cust-a@example.test",
  role: "customer",
  status: "active",
};
const CUSTOMER_B = {
  _id: "cust-b",
  name: "Customer B",
  email: "cust-b@example.test",
  role: "customer",
  status: "active",
};
const MANAGER_A = {
  _id: "mgr-a",
  name: "Manager A",
  email: "mgr-a@example.test",
  role: "manager",
  status: "active",
};
const MANAGER_B = {
  _id: "mgr-b",
  name: "Manager B",
  email: "mgr-b@example.test",
  role: "manager",
  status: "active",
};
const ADMIN = {
  _id: "admin-1",
  name: "Admin One",
  email: "admin@example.test",
  role: "admin",
  status: "active",
};

function futureIso() {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
}

function baseBookingPayload() {
  return {
    packageId: VALID_ID,
    eventType: "Wedding",
    eventDate: futureIso(),
    eventLocation: {
      venueName: "Lotus Hall",
      addressLine: "10 Banani Road",
      city: "Dhaka",
      postalCode: "1213",
      country: "Bangladesh",
    },
    guestCount: 50,
  };
}

describe("QA security tests", () => {
  let tokenCustA;
  let tokenCustB;
  let tokenMgrA;
  let tokenMgrB;
  let tokenAdmin;

  beforeEach(async () => {
    harness.users.clear();
    for (const user of [CUSTOMER_A, CUSTOMER_B, MANAGER_A, MANAGER_B, ADMIN]) {
      harness.users.set(user._id, user);
    }
    tokenCustA = await harness.createToken(CUSTOMER_A._id);
    tokenCustB = await harness.createToken(CUSTOMER_B._id);
    tokenMgrA = await harness.createToken(MANAGER_A._id);
    tokenMgrB = await harness.createToken(MANAGER_B._id);
    tokenAdmin = await harness.createToken(ADMIN._id);

    for (const group of [
      harness.bookingRepo,
      harness.packagesRepo,
      harness.notificationsRepo,
      harness.paymentsRepo,
      harness.managerPaymentsRepo,
    ]) {
      for (const fn of Object.values(group)) fn.mockReset();
    }
    harness.bookingRepo.serializeBooking.mockImplementation((b) => b);
  });

  describe("JWT integrity, expiration, issuer, audience, and missing token", () => {
    it("rejects missing, malformed, tampered, alg:none, expired, wrong-iss, and wrong-aud tokens", async () => {
      const noToken = await request(app).get("/api/v1/auth/me");
      expect(noToken.status).toBe(401);

      const badPrefix = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Basic ${tokenCustA}`);
      expect(badPrefix.status).toBe(401);

      const algNone = `${Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url")}.${Buffer.from(JSON.stringify({ sub: "admin-1", tokenUse: "caterpro-api" })).toString("base64url")}.`;
      const tamperedParts = tokenCustA.split(".");
      tamperedParts[1] = Buffer.from(
        JSON.stringify({ sub: "admin-1", tokenUse: "caterpro-api" }),
      ).toString("base64url");
      const tampered = tamperedParts.join(".");

      const expired = await harness.createToken(CUSTOMER_A._id, {
        expiration: Math.floor(Date.now() / 1000) - 30,
      });
      const wrongIssuer = await harness.createToken(CUSTOMER_A._id, {
        issuer: "https://attacker.example.invalid",
      });
      const wrongAudience = await harness.createToken(CUSTOMER_A._id, {
        audience: "other-audience",
      });
      const wrongUse = await harness.createToken(CUSTOMER_A._id, {
        tokenUse: "session-only",
      });

      for (const token of [
        algNone,
        tampered,
        expired,
        wrongIssuer,
        wrongAudience,
        wrongUse,
      ]) {
        const res = await request(app)
          .get("/api/v1/auth/me")
          .set("Authorization", `Bearer ${token}`);
        expect(res.status).toBe(401);
        expect(res.body.errors[0].code).toBe("INVALID_TOKEN");
      }
    });
  });

  describe("Cross-user and cross-manager isolation", () => {
    it("prevents Customer B from reading or cancelling Customer A booking", async () => {
      harness.bookingRepo.findCustomerBooking.mockImplementation(
        async (customerId) =>
          customerId === CUSTOMER_A._id ? { id: VALID_ID, customerId } : null,
      );
      harness.bookingRepo.withBookingTransaction.mockImplementation((op) =>
        op({}),
      );
      harness.bookingRepo.cancelPendingCustomerBooking.mockImplementation(
        async (customerId) =>
          customerId === CUSTOMER_A._id ? { cancelled: true, booking: {} } : null,
      );

      const readRes = await request(app)
        .get(`/api/v1/bookings/${VALID_ID}`)
        .set("Authorization", `Bearer ${tokenCustB}`);
      expect(readRes.status).toBe(404);
      expect(harness.bookingRepo.findCustomerBooking).toHaveBeenCalledWith(
        CUSTOMER_B._id,
        VALID_ID,
      );

      const cancelRes = await request(app)
        .patch(`/api/v1/bookings/${VALID_ID}/cancel`)
        .set("Authorization", `Bearer ${tokenCustB}`)
        .send({ reason: "Unauthorized cancel" });
      expect(cancelRes.status).toBe(404);
    });

    it("prevents Customer B from marking or deleting Customer A notifications", async () => {
      harness.notificationsRepo.markUserNotificationRead.mockResolvedValue(null);
      harness.notificationsRepo.deleteUserNotification.mockResolvedValue(false);

      const patchRes = await request(app)
        .patch(`/api/v1/notifications/${VALID_ID}/read`)
        .set("Authorization", `Bearer ${tokenCustB}`);
      expect(patchRes.status).toBe(404);
      expect(
        harness.notificationsRepo.markUserNotificationRead,
      ).toHaveBeenCalledWith(CUSTOMER_B._id, VALID_ID);

      const delRes = await request(app)
        .delete(`/api/v1/notifications/${VALID_ID}`)
        .set("Authorization", `Bearer ${tokenCustB}`);
      expect(delRes.status).toBe(404);
      expect(
        harness.notificationsRepo.deleteUserNotification,
      ).toHaveBeenCalledWith(CUSTOMER_B._id, VALID_ID);
    });

    it("prevents Manager B from viewing, deciding, or progressing Manager A bookings", async () => {
      harness.bookingRepo.findManagerBooking.mockResolvedValue(null);
      harness.bookingRepo.findManagerBookingForUpdate.mockResolvedValue(null);

      const getRes = await request(app)
        .get(`/api/v1/manager/bookings/${VALID_ID}`)
        .set("Authorization", `Bearer ${tokenMgrB}`);
      expect(getRes.status).toBe(404);
      expect(harness.bookingRepo.findManagerBooking).toHaveBeenCalledWith(
        MANAGER_B._id,
        VALID_ID,
      );

      const decisionRes = await request(app)
        .patch(`/api/v1/manager/bookings/${VALID_ID}/decision`)
        .set("Authorization", `Bearer ${tokenMgrB}`)
        .send({ decision: "accept" });
      expect(decisionRes.status).toBe(404);

      const progressRes = await request(app)
        .patch(`/api/v1/bookings/${VALID_ID}/status`)
        .set("Authorization", `Bearer ${tokenMgrB}`)
        .send({ status: "Preparation" });
      expect(progressRes.status).toBe(404);
    });

    it("prevents Manager B from accessing Manager A packages", async () => {
      harness.packagesRepo.findManagerPackage.mockResolvedValue(null);

      const getRes = await request(app)
        .get(`/api/v1/manager/packages/${VALID_ID}`)
        .set("Authorization", `Bearer ${tokenMgrB}`);
      expect(getRes.status).toBe(404);
      expect(harness.packagesRepo.findManagerPackage).toHaveBeenCalledWith(
        MANAGER_B._id,
        VALID_ID,
      );
    });
  });

  describe("Privilege escalation & price manipulation", () => {
    it("rejects client-supplied price, total, paymentStatus, role, or ownership fields on booking creation", async () => {
      const tamperedPayloads = [
        { totalAmount: 1 },
        { pricePerPerson: 0.01 },
        { paymentStatus: "Paid" },
        { bookingStatus: "Confirmed" },
        { managerId: MANAGER_A._id },
        { customerId: CUSTOMER_B._id },
        { role: "admin" },
      ];

      for (const extra of tamperedPayloads) {
        const res = await request(app)
          .post("/api/v1/bookings")
          .set("Authorization", `Bearer ${tokenCustA}`)
          .send({ ...baseBookingPayload(), ...extra });
        expect(res.status, JSON.stringify(extra)).toBe(400);
        expect(res.body.errors[0].code).toBe("VALIDATION_ERROR");
      }
      expect(harness.bookingRepo.insertBooking).not.toHaveBeenCalled();
    });

    it("rejects role and status mass-assignment on profile and business-profile PATCH", async () => {
      const profileRes = await request(app)
        .patch("/api/v1/profiles/me")
        .set("Authorization", `Bearer ${tokenCustA}`)
        .send({ name: "Legit Name", role: "admin", status: "active" });
      expect(profileRes.status).toBe(400);

      const bizRes = await request(app)
        .patch("/api/v1/manager/business-profile")
        .set("Authorization", `Bearer ${tokenMgrA}`)
        .send({
          name: "Cater Co",
          description: "Desc",
          contactNumber: "+8801712345678",
          address: {
            addressLine: "12 Road",
            city: "Dhaka",
            postalCode: "1205",
            country: "Bangladesh",
          },
          role: "admin",
        });
      expect(bizRes.status).toBe(400);
    });

    it("denies unauthorized roles from payment, booking, event, and AI endpoints", async () => {
      // Customer cannot call manager/admin payment endpoints
      expect(
        (
          await request(app)
            .get("/api/v1/manager/payments")
            .set("Authorization", `Bearer ${tokenCustA}`)
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .get("/api/v1/admin/transactions")
            .set("Authorization", `Bearer ${tokenCustA}`)
        ).status,
      ).toBe(403);

      // Manager cannot call customer payment history or create bookings or AI
      expect(
        (
          await request(app)
            .get("/api/v1/payments")
            .set("Authorization", `Bearer ${tokenMgrA}`)
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .post("/api/v1/bookings")
            .set("Authorization", `Bearer ${tokenMgrA}`)
            .send(baseBookingPayload())
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .post("/api/v1/ai/recommendations")
            .set("Authorization", `Bearer ${tokenMgrA}`)
            .send({ message: "Suggest a wedding package" })
        ).status,
      ).toBe(403);

      // Admin cannot impersonate customer booking creation or manager event progression
      expect(
        (
          await request(app)
            .post("/api/v1/bookings")
            .set("Authorization", `Bearer ${tokenAdmin}`)
            .send(baseBookingPayload())
        ).status,
      ).toBe(403);
      expect(
        (
          await request(app)
            .patch(`/api/v1/bookings/${VALID_ID}/status`)
            .set("Authorization", `Bearer ${tokenAdmin}`)
            .send({ status: "Completed" })
        ).status,
      ).toBe(403);
    });
  });

  describe("Payment gateway endpoints fail closed", () => {
    it("rejects malformed session init, forged callbacks, and unimplemented payment reads", async () => {
      const sessionRes = await request(app)
        .post(`/api/v1/bookings/${VALID_ID}/payment-session`)
        .set("Authorization", `Bearer ${tokenCustA}`)
        .send({});
      expect(sessionRes.status).toBe(400);

      const callbackRes = await request(app)
        .post("/api/v1/payments/sslcommerz/callback")
        .send({ status: "VALID", val_id: "replay-val-id", amount: "1.00" });
      expect(callbackRes.status).toBe(400);
      expect(callbackRes.body.errors?.[0]?.code).toBe(
        "INVALID_GATEWAY_CALLBACK",
      );

      const detailRes = await request(app)
        .get(`/api/v1/payments/${VALID_ID}`)
        .set("Authorization", `Bearer ${tokenCustA}`);
      expect(detailRes.status).toBe(404);

      const verifyRes = await request(app)
        .get(`/api/v1/payments/${VALID_ID}/verification`)
        .set("Authorization", `Bearer ${tokenCustA}`);
      expect(verifyRes.status).toBe(404);
    });
  });

  describe("NoSQL injection & invalid ObjectIds", () => {
    it("rejects MongoDB operator injection objects in JSON request bodies", async () => {
      const bookingInj = await request(app)
        .post("/api/v1/bookings")
        .set("Authorization", `Bearer ${tokenCustA}`)
        .send({
          ...baseBookingPayload(),
          packageId: { $ne: null },
        });
      expect(bookingInj.status).toBe(400);

      const contactInj = await request(app)
        .post("/api/v1/contact")
        .send({
          name: { $gt: "" },
          email: "test@example.test",
          subject: "Test",
          message: "Hello",
        });
      expect(contactInj.status).toBe(400);

      const aiInj = await request(app)
        .post("/api/v1/ai/recommendations")
        .set("Authorization", `Bearer ${tokenCustA}`)
        .send({ message: { $where: "1==1" } });
      expect(aiInj.status).toBe(400);
    });

    it("rejects unexpected query injection parameters under strict validation", async () => {
      const pkgInj = await request(app).get(
        "/api/v1/packages?$where=function(){return true}",
      );
      expect(pkgInj.status).toBe(400);

      const payInj = await request(app)
        .get("/api/v1/payments?paymentStatus[$ne]=Failed")
        .set("Authorization", `Bearer ${tokenCustA}`);
      expect(payInj.status).toBe(400);
    });

    it("rejects malformed ObjectId params across resource routes", async () => {
      const badIds = ["not-an-id", "12345", "66f00000000000000000000g", `${VALID_ID}0`];
      for (const badId of badIds) {
        expect(
          (
            await request(app)
              .get(`/api/v1/bookings/${badId}`)
              .set("Authorization", `Bearer ${tokenCustA}`)
          ).status,
          `GET /bookings/${badId}`,
        ).toBe(400);
        expect(
          (await request(app).get(`/api/v1/packages/${badId}`)).status,
          `GET /packages/${badId}`,
        ).toBe(400);
        expect(
          (
            await request(app)
              .get(`/api/v1/admin/transactions/${badId}`)
              .set("Authorization", `Bearer ${tokenAdmin}`)
          ).status,
          `GET /admin/transactions/${badId}`,
        ).toBe(400);
        expect(
          (
            await request(app)
              .patch(`/api/v1/notifications/${badId}/read`)
              .set("Authorization", `Bearer ${tokenCustA}`)
          ).status,
          `PATCH /notifications/${badId}/read`,
        ).toBe(400);
      }
    });
  });

  describe("Invalid event transitions & replayed decisions over HTTP", () => {
    it("rejects invalid event target statuses and backward/skipped transitions", async () => {
      const invalidBody = await request(app)
        .patch(`/api/v1/bookings/${VALID_ID}/status`)
        .set("Authorization", `Bearer ${tokenMgrA}`)
        .send({ status: "Paid" });
      expect(invalidBody.status).toBe(400);

      harness.bookingRepo.findManagerBookingForUpdate.mockResolvedValue({
        _id: VALID_ID,
        customerId: CUSTOMER_A._id,
        managerId: MANAGER_A._id,
        bookingStatus: "Confirmed",
        packageSnapshot: { name: "Test Feast" },
      });

      const skipRes = await request(app)
        .patch(`/api/v1/bookings/${VALID_ID}/status`)
        .set("Authorization", `Bearer ${tokenMgrA}`)
        .send({ status: "Completed" });
      expect(skipRes.status).toBe(409);
      expect(skipRes.body.errors[0].code).toBe("INVALID_EVENT_TRANSITION");
    });

    it("rejects replayed manager acceptance of an already-Confirmed booking", async () => {
      harness.bookingRepo.findManagerBookingForUpdate.mockResolvedValue({
        _id: OTHER_ID,
        customerId: CUSTOMER_A._id,
        managerId: MANAGER_A._id,
        bookingStatus: "Confirmed",
        packageSnapshot: { name: "Test Feast" },
      });

      const replayRes = await request(app)
        .patch(`/api/v1/manager/bookings/${OTHER_ID}/decision`)
        .set("Authorization", `Bearer ${tokenMgrA}`)
        .send({ decision: "accept" });
      expect(replayRes.status).toBe(409);
      expect(replayRes.body.errors[0].code).toBe("INVALID_BOOKING_TRANSITION");
    });
  });
});
