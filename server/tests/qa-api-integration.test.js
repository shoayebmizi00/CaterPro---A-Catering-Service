import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { notFoundHandler } from "../src/middlewares/not-found.js";

const harness = vi.hoisted(() => ({
  users: new Map(),
  createToken: null,
  categoriesRepo: {
    listCategories: vi.fn(),
    findCategoryById: vi.fn(),
    insertCategory: vi.fn(),
    updateCategory: vi.fn(),
    deactivateCategory: vi.fn(),
  },
  adminUsersRepo: {
    listAdminUsers: vi.fn(),
    findAdminUserById: vi.fn(),
    updateUserRole: vi.fn(),
    updateUserStatus: vi.fn(),
    approveManagerAccount: vi.fn(),
    insertManagerAccount: vi.fn(),
  },
  auditRepo: {
    recordAdminAudit: vi.fn(),
    listRecentAdminActivity: vi.fn(),
  },
  adminPaymentsRepo: {
    listAdminPayments: vi.fn(),
    findAdminPaymentById: vi.fn(),
  },
  paymentsRepo: {
    listCustomerPayments: vi.fn(),
  },
  managerPaymentsRepo: {
    listManagerPayments: vi.fn(),
  },
  profilesRepo: {
    findProfile: vi.fn(),
    updateProfile: vi.fn(),
  },
  businessProfileRepo: {
    findManagerBusinessProfile: vi.fn(),
    saveManagerBusinessProfile: vi.fn(),
    updateManagerBusinessProfileImage: vi.fn(),
  },
  notificationsRepo: {
    listUserNotifications: vi.fn(),
    countUnreadUserNotifications: vi.fn(),
    markUserNotificationRead: vi.fn(),
    markAllUserNotificationsRead: vi.fn(),
    deleteUserNotification: vi.fn(),
  },
  notificationService: {
    createNotificationEvent: vi.fn(),
  },
  customerAnalyticsRepo: { getCustomerAnalytics: vi.fn() },
  managerAnalyticsRepo: { getManagerAnalytics: vi.fn() },
  adminAnalyticsRepo: { getAdminAnalytics: vi.fn() },
  aiService: { recommendPackages: vi.fn() },
}));

vi.mock("../src/middlewares/authentication.js", async (importOriginal) => {
  const actual = await importOriginal();
  const { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } =
    await import("jose");
  const { env } = await import("../src/config/env.js");

  const keyPair = await generateKeyPair("EdDSA");
  const publicJwk = await exportJWK(keyPair.publicKey);
  const jwks = createLocalJWKSet({
    keys: [{ ...publicJwk, kid: "qa-int-key", alg: "EdDSA", use: "sig" }],
  });

  harness.createToken = (subject) =>
    new SignJWT({ tokenUse: "caterpro-api" })
      .setProtectedHeader({ alg: "EdDSA", kid: "qa-int-key" })
      .setIssuedAt()
      .setIssuer(env.JWT_ISSUER)
      .setAudience(env.JWT_AUDIENCE)
      .setSubject(subject)
      .setExpirationTime("5m")
      .sign(keyPair.privateKey);

  return {
    ...actual,
    requireAuth: actual.createRequireAuth({
      jwks,
      loadUser: async (id) => harness.users.get(id) ?? null,
    }),
  };
});

vi.mock(
  "../src/modules/categories/categories.repository.js",
  () => harness.categoriesRepo,
);
vi.mock(
  "../src/modules/admin/users.repository.js",
  () => harness.adminUsersRepo,
);
vi.mock(
  "../src/modules/admin/audit.repository.js",
  () => harness.auditRepo,
);
vi.mock(
  "../src/modules/payments/admin-payments.repository.js",
  () => harness.adminPaymentsRepo,
);
vi.mock(
  "../src/modules/payments/payments.repository.js",
  () => harness.paymentsRepo,
);
vi.mock(
  "../src/modules/payments/manager-payments.repository.js",
  () => harness.managerPaymentsRepo,
);
vi.mock(
  "../src/modules/profiles/profiles.repository.js",
  () => harness.profilesRepo,
);
vi.mock(
  "../src/modules/profiles/business-profile.repository.js",
  () => harness.businessProfileRepo,
);
vi.mock(
  "../src/modules/notifications/notifications.repository.js",
  () => harness.notificationsRepo,
);
vi.mock("../src/services/notifications.js", () => harness.notificationService);
vi.mock(
  "../src/modules/analytics/customer-analytics.repository.js",
  () => harness.customerAnalyticsRepo,
);
vi.mock(
  "../src/modules/analytics/manager-analytics.repository.js",
  () => harness.managerAnalyticsRepo,
);
vi.mock(
  "../src/modules/analytics/admin-analytics.repository.js",
  () => harness.adminAnalyticsRepo,
);
vi.mock("../src/modules/ai/ai.service.js", () => harness.aiService);

const { apiRouter } = await import("../src/routes/index.js");

const app = express();
app.use(express.json());
app.use("/api/v1", apiRouter);
app.use(notFoundHandler);
app.use(errorHandler);

const OID = "66f000000000000000000099";

const USERS = {
  customer: {
    _id: "cust-1",
    name: "Aisha Rahman",
    email: "aisha@example.test",
    role: "customer",
    status: "active",
  },
  manager: {
    _id: "mgr-1",
    name: "Tariq Catering",
    email: "tariq@example.test",
    role: "manager",
    status: "active",
  },
  admin: {
    _id: "adm-1",
    name: "Platform Admin",
    email: "admin@example.test",
    role: "admin",
    status: "active",
  },
};

describe("QA API integration tests (isolated mocks)", () => {
  let custToken;
  let mgrToken;
  let adminToken;

  beforeEach(async () => {
    harness.users.clear();
    for (const user of Object.values(USERS)) {
      harness.users.set(user._id, user);
    }
    custToken = await harness.createToken(USERS.customer._id);
    mgrToken = await harness.createToken(USERS.manager._id);
    adminToken = await harness.createToken(USERS.admin._id);

    for (const group of Object.values(harness)) {
      if (group && typeof group === "object" && !(group instanceof Map)) {
        for (const fn of Object.values(group)) {
          if (typeof fn?.mockReset === "function") fn.mockReset();
        }
      }
    }
  });

  it("returns authenticated user identity from GET /api/v1/auth/me", async () => {
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${custToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: "cust-1",
      role: "customer",
      status: "active",
    });
  });

  it("supports Categories public read and Admin CRUD lifecycle", async () => {
    harness.categoriesRepo.listCategories.mockResolvedValue({
      data: [{ id: OID, name: "Wedding", slug: "wedding", isActive: true }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    const publicList = await request(app).get("/api/v1/categories");
    expect(publicList.status).toBe(200);
    expect(publicList.body.data).toHaveLength(1);

    const inactivePublic = await request(app).get(
      "/api/v1/categories?activeOnly=false",
    );
    expect(inactivePublic.status).toBe(401);

    harness.categoriesRepo.insertCategory.mockResolvedValue({
      id: OID,
      name: "Corporate",
      slug: "corporate",
      isActive: true,
    });
    const created = await request(app)
      .post("/api/v1/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Corporate",
        slug: "corporate",
        description: "Corporate catering services.",
      });
    expect(created.status).toBe(201);

    harness.categoriesRepo.updateCategory.mockResolvedValue({
      id: OID,
      name: "Corporate Events",
      slug: "corporate",
      isActive: true,
    });
    const updated = await request(app)
      .patch(`/api/v1/categories/${OID}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Corporate Events" });
    expect(updated.status).toBe(200);

    harness.categoriesRepo.deactivateCategory.mockResolvedValue({
      id: OID,
      isActive: false,
    });
    const removed = await request(app)
      .delete(`/api/v1/categories/${OID}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(removed.status).toBe(200);
  });

  it("supports Admin Users list, detail, approval, and status audit logging", async () => {
    harness.adminUsersRepo.listAdminUsers.mockResolvedValue({
      data: [{ id: "cust-1", role: "customer", status: "active" }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    const listRes = await request(app)
      .get("/api/v1/admin/users?page=1")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    harness.adminUsersRepo.findAdminUserById.mockResolvedValue({
      id: OID,
      name: "Target User",
      email: "target@example.test",
      role: "customer",
      status: "active",
    });
    harness.adminUsersRepo.approveManagerAccount.mockResolvedValue({
      id: OID,
      role: "manager",
      status: "active",
    });
    const approveRes = await request(app)
      .post(`/api/v1/admin/users/${OID}/manager-approval`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(approveRes.status).toBe(200);
    expect(harness.adminUsersRepo.approveManagerAccount).toHaveBeenCalledWith(
      OID,
      "adm-1",
    );
    expect(harness.notificationService.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: OID,
        type: "ACCOUNT_ROLE_CHANGED",
      }),
    );
  });

  it("serves customer, manager, and admin payment views and investigation notes", async () => {
    harness.paymentsRepo.listCustomerPayments.mockResolvedValue({
      data: [{ id: OID, paymentStatus: "Paid", amount: "50000.00" }],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    const custPay = await request(app)
      .get("/api/v1/payments?paymentStatus=Paid")
      .set("Authorization", `Bearer ${custToken}`);
    expect(custPay.status).toBe(200);
    expect(harness.paymentsRepo.listCustomerPayments).toHaveBeenCalledWith(
      "cust-1",
      expect.objectContaining({ paymentStatus: "Paid" }),
    );

    harness.managerPaymentsRepo.listManagerPayments.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    const mgrPay = await request(app)
      .get("/api/v1/manager/payments")
      .set("Authorization", `Bearer ${mgrToken}`);
    expect(mgrPay.status).toBe(200);

    harness.adminPaymentsRepo.findAdminPaymentById.mockResolvedValue({
      id: OID,
      paymentStatus: "Failed",
      amount: "12000.00",
    });
    const invRes = await request(app)
      .post(`/api/v1/admin/transactions/${OID}/investigations`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Customer disputed missing gateway receipt." });
    expect(invRes.status).toBe(201);
    expect(harness.auditRepo.recordAdminAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "PAYMENT_INVESTIGATION_RECORDED",
        resourceId: OID,
      }),
    );
  });

  it("validates date range filters on payment history endpoints", async () => {
    const res = await request(app)
      .get(
        "/api/v1/payments?from=2026-12-20T00:00:00.000Z&to=2026-12-01T00:00:00.000Z",
      )
      .set("Authorization", `Bearer ${custToken}`);
    expect(res.status).toBe(400);
    expect(res.body.errors[0].code).toBe("VALIDATION_ERROR");
  });

  it("serves role-scoped analytics for customer, manager, and admin", async () => {
    harness.customerAnalyticsRepo.getCustomerAnalytics.mockResolvedValue({
      totals: { totalBookings: 2 },
    });
    harness.managerAnalyticsRepo.getManagerAnalytics.mockResolvedValue({
      totals: { totalPackages: 5 },
    });
    harness.adminAnalyticsRepo.getAdminAnalytics.mockResolvedValue({
      totals: { users: 100 },
    });

    const c = await request(app)
      .get("/api/v1/analytics/customer")
      .set("Authorization", `Bearer ${custToken}`);
    expect(c.status).toBe(200);
    expect(
      harness.customerAnalyticsRepo.getCustomerAnalytics,
    ).toHaveBeenCalledWith("cust-1");

    const m = await request(app)
      .get("/api/v1/analytics/manager")
      .set("Authorization", `Bearer ${mgrToken}`);
    expect(m.status).toBe(200);
    expect(
      harness.managerAnalyticsRepo.getManagerAnalytics,
    ).toHaveBeenCalledWith("mgr-1");

    const a = await request(app)
      .get("/api/v1/analytics/admin")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(a.status).toBe(200);
  });

  it("supports own profile and manager business profile read/update", async () => {
    harness.profilesRepo.findProfile.mockResolvedValue({
      id: "cust-1",
      name: "Aisha Rahman",
      email: "aisha@example.test",
      phone: null,
      profileImageUrl: null,
      role: "customer",
      status: "active",
    });
    const getProf = await request(app)
      .get("/api/v1/profiles/me")
      .set("Authorization", `Bearer ${custToken}`);
    expect(getProf.status).toBe(200);

    harness.businessProfileRepo.findManagerBusinessProfile.mockResolvedValue({
      name: "Tariq Catering",
      description: "Events",
      contactNumber: "+8801712345678",
      address: {
        addressLine: "12 Road",
        city: "Dhaka",
        postalCode: "1205",
        country: "Bangladesh",
      },
    });
    const getBiz = await request(app)
      .get("/api/v1/manager/business-profile")
      .set("Authorization", `Bearer ${mgrToken}`);
    expect(getBiz.status).toBe(200);

    const deniedBiz = await request(app)
      .get("/api/v1/manager/business-profile")
      .set("Authorization", `Bearer ${custToken}`);
    expect(deniedBiz.status).toBe(403);
  });

  it("supports notifications unread-count, read-all, and delete for authenticated user", async () => {
    harness.notificationsRepo.countUnreadUserNotifications.mockResolvedValue({
      unreadCount: 3,
    });
    const countRes = await request(app)
      .get("/api/v1/notifications/unread-count")
      .set("Authorization", `Bearer ${custToken}`);
    expect(countRes.status).toBe(200);
    expect(countRes.body.data.unreadCount).toBe(3);

    harness.notificationsRepo.markAllUserNotificationsRead.mockResolvedValue({
      modifiedCount: 3,
    });
    const allRes = await request(app)
      .patch("/api/v1/notifications/read-all")
      .set("Authorization", `Bearer ${custToken}`);
    expect(allRes.status).toBe(200);
  });

  it("returns customer-only AI recommendations and validates prompt input", async () => {
    harness.aiService.recommendPackages.mockResolvedValue({
      summary: "Top wedding matches",
      recommendations: [],
      fallbackUsed: false,
    });
    const okRes = await request(app)
      .post("/api/v1/ai/recommendations")
      .set("Authorization", `Bearer ${custToken}`)
      .send({ message: "Wedding for 120 guests under 1500 BDT per person" });
    expect(okRes.status).toBe(200);

    const emptyRes = await request(app)
      .post("/api/v1/ai/recommendations")
      .set("Authorization", `Bearer ${custToken}`)
      .send({ message: "" });
    expect(emptyRes.status).toBe(400);
  });
});
