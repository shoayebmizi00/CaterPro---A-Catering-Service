import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getManagerAnalytics: vi.fn(),
  listManagerPayments: vi.fn(),
  getOwnBusinessProfile: vi.fn(),
  editOwnBusinessProfile: vi.fn(),
  uploadOwnBusinessImage: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  user: { id: "manager-one", role: "manager", status: "active" },
}));

vi.mock("../src/modules/analytics/manager-analytics.repository.js", () => ({
  getManagerAnalytics: mocks.getManagerAnalytics,
}));
vi.mock("../src/modules/payments/manager-payments.repository.js", () => ({
  listManagerPayments: mocks.listManagerPayments,
}));
vi.mock("../src/modules/profiles/business-profile.service.js", () => ({
  getOwnBusinessProfile: mocks.getOwnBusinessProfile,
  editOwnBusinessProfile: mocks.editOwnBusinessProfile,
  uploadOwnBusinessImage: mocks.uploadOwnBusinessImage,
}));
vi.mock("../src/middlewares/authentication.js", () => ({
  requireAuth: (request, response, next) => {
    request.authenticatedUser = authState.user;
    next();
  },
}));

const { apiRouter } = await import("../src/routes/index.js");
const { errorHandler } = await import("../src/middlewares/error-handler.js");

const testApi = express();
testApi.use(express.json());
testApi.use("/api/v1", apiRouter);
testApi.use(errorHandler);

describe("manager dashboard APIs", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    authState.user = {
      id: "manager-one",
      role: "manager",
      status: "active",
    };
  });

  it("returns analytics only for the authenticated Manager", async () => {
    mocks.getManagerAnalytics.mockResolvedValue({
      totalPackages: 3,
      totalBookingRequests: 7,
      totalRevenueReceived: "1250.00",
      pendingPayments: { count: 1, amount: "400.00" },
      failedTransactions: { count: 2, amount: "700.00" },
    });

    const response = await request(testApi)
      .get("/api/v1/analytics/manager")
      .expect(200);

    expect(mocks.getManagerAnalytics).toHaveBeenCalledWith("manager-one");
    expect(response.body.data.totalRevenueReceived).toBe("1250.00");

    authState.user.role = "customer";
    await request(testApi).get("/api/v1/analytics/manager").expect(403);
    expect(mocks.getManagerAnalytics).toHaveBeenCalledTimes(1);
  });

  it("scopes payment history to the signed-in Manager and validates filters", async () => {
    mocks.listManagerPayments.mockResolvedValue({
      data: [],
      meta: { page: 2, limit: 10, total: 0, totalPages: 0 },
    });

    await request(testApi)
      .get("/api/v1/manager/payments?page=2&paymentStatus=Paid")
      .expect(200);
    expect(mocks.listManagerPayments).toHaveBeenCalledWith(
      "manager-one",
      expect.objectContaining({ page: 2, limit: 10, paymentStatus: "Paid" }),
    );

    authState.user = {
      id: "manager-two",
      role: "manager",
      status: "active",
    };
    await request(testApi).get("/api/v1/manager/payments?page=1").expect(200);
    expect(mocks.listManagerPayments).toHaveBeenLastCalledWith(
      "manager-two",
      expect.objectContaining({ page: 1 }),
    );

    authState.user.role = "customer";
    await request(testApi).get("/api/v1/manager/payments").expect(403);
    await request(testApi)
      .get("/api/v1/manager/payments?paymentStatus=Refunded")
      .expect(403);
    expect(mocks.listManagerPayments).toHaveBeenCalledTimes(2);
  });

  it("keeps business profile reads and updates manager-scoped and rejects mass assignment", async () => {
    mocks.getOwnBusinessProfile.mockResolvedValue({ name: "Garden Kitchen" });
    mocks.editOwnBusinessProfile.mockResolvedValue({
      name: "Garden Kitchen",
      contactNumber: null,
    });

    const response = await request(testApi)
      .get("/api/v1/manager/business-profile")
      .expect(200);
    expect(response.body.data.name).toBe("Garden Kitchen");
    expect(mocks.getOwnBusinessProfile).toHaveBeenCalledWith("manager-one");

    await request(testApi)
      .patch("/api/v1/manager/business-profile")
      .send({
        name: "Garden Kitchen",
        description: "Seasonal catering",
        contactNumber: "",
        address: {
          addressLine: "",
          city: "",
          postalCode: "",
          country: "",
        },
        role: "admin",
      })
      .expect(400);
    expect(mocks.editOwnBusinessProfile).not.toHaveBeenCalled();

    await request(testApi)
      .patch("/api/v1/manager/business-profile")
      .send({
        name: "Garden Kitchen",
        description: "Seasonal catering",
        contactNumber: "",
        address: {
          addressLine: "",
          city: "",
          postalCode: "",
          country: "",
        },
      })
      .expect(200);
    expect(mocks.editOwnBusinessProfile).toHaveBeenCalledWith(
      "manager-one",
      expect.objectContaining({
        name: "Garden Kitchen",
        contactNumber: null,
      }),
    );
  });
});
