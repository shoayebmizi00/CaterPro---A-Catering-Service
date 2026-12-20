import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../src/utils/app-error.js";
import {
  createManagerAccount,
  reviewManagerApplicationRequest,
} from "../src/modules/admin/users.service.js";

const repository = vi.hoisted(() => ({
  approveManagerAccount: vi.fn(),
  findAdminUserById: vi.fn(),
  insertManagerAccount: vi.fn(),
  listAdminUsers: vi.fn(),
  reviewManagerApplication: vi.fn(),
  updateUserRole: vi.fn(),
  updateUserStatus: vi.fn(),
}));

const audit = vi.hoisted(() => ({
  recordAdminAudit: vi.fn(),
  listRecentAdminActivity: vi.fn(),
}));

vi.mock("../src/modules/admin/users.repository.js", () => repository);
vi.mock("../src/modules/admin/audit.repository.js", () => audit);

const notifications = vi.hoisted(() => ({
  createNotificationEvent: vi.fn(),
}));
vi.mock("../src/services/notifications.js", () => notifications);

const managerInput = {
  name: "Rahim Uddin",
  email: "rahim@example.test",
  password: "a-strong-password-123",
  phone: "+8801700000000",
  actorId: "admin-account",
};

describe("admin manager account creation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notifications.createNotificationEvent.mockReset();
    notifications.createNotificationEvent.mockResolvedValue({});
  });

  it("creates an active Manager account and records an audit entry", async () => {
    repository.insertManagerAccount.mockResolvedValue({
      duplicate: false,
      userId: "manager-id",
    });
    repository.findAdminUserById.mockResolvedValue({
      id: "manager-id",
      name: managerInput.name,
      role: "manager",
      status: "active",
    });

    const user = await createManagerAccount(managerInput);

    expect(repository.insertManagerAccount).toHaveBeenCalledWith({
      name: managerInput.name,
      email: managerInput.email,
      password: managerInput.password,
      phone: managerInput.phone,
    });
    expect(user).toMatchObject({ id: "manager-id", role: "manager" });
    expect(audit.recordAdminAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "admin-account",
        action: "MANAGER_ACCOUNT_CREATED",
        resourceType: "user",
        resourceId: "manager-id",
        details: { role: "manager" },
      }),
    );
    const auditPayload = audit.recordAdminAudit.mock.calls[0][0];
    expect(JSON.stringify(auditPayload)).not.toContain(managerInput.email);
    expect(JSON.stringify(auditPayload)).not.toContain(managerInput.password);
    expect(notifications.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "manager-id",
        type: "ACCOUNT_CREATED",
        relatedResource: { type: "user", id: "manager-id" },
      }),
    );
  });

  it("reports a conflicting email without writing an audit entry", async () => {
    repository.insertManagerAccount.mockResolvedValue({ duplicate: true });

    const error = await createManagerAccount(managerInput).catch(
      (caught) => caught,
    );

    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(409);
    expect(error.code).toBe("DUPLICATE_EMAIL");
    expect(audit.recordAdminAudit).not.toHaveBeenCalled();
    expect(notifications.createNotificationEvent).not.toHaveBeenCalled();
    expect(repository.findAdminUserById).not.toHaveBeenCalled();
  });

  it("never downgrades the created account away from Manager", async () => {
    repository.insertManagerAccount.mockResolvedValue({
      duplicate: false,
      userId: "manager-id",
    });
    repository.findAdminUserById.mockResolvedValue({
      id: "manager-id",
      role: "manager",
      status: "active",
    });

    const user = await createManagerAccount(managerInput);

    expect(user.role).toBe("manager");
    expect(user.status).toBe("active");
  });

  it("approves a pending application through the Admin review path", async () => {
    repository.reviewManagerApplication.mockResolvedValue({
      id: "customer-id",
      role: "manager",
      managerApplication: { status: "approved" },
      updatedAt: "2026-12-20T00:00:00.000Z",
    });

    const user = await reviewManagerApplicationRequest({
      userId: "customer-id",
      decision: "approved",
      actorId: "admin-account",
    });

    expect(repository.reviewManagerApplication).toHaveBeenCalledWith(
      "customer-id",
      "approved",
      "admin-account",
    );
    expect(user.role).toBe("manager");
    expect(notifications.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "MANAGER_APPLICATION_APPROVED",
        userId: "customer-id",
      }),
    );
  });

  it("declines an application while leaving the account a Customer", async () => {
    repository.reviewManagerApplication.mockResolvedValue({
      id: "customer-id",
      role: "customer",
      managerApplication: { status: "rejected" },
    });

    const user = await reviewManagerApplicationRequest({
      userId: "customer-id",
      decision: "rejected",
      actorId: "admin-account",
    });

    expect(user.role).toBe("customer");
    expect(notifications.createNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "MANAGER_APPLICATION_REJECTED",
        userId: "customer-id",
      }),
    );
  });
});
