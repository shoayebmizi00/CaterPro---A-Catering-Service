import { describe, expect, it } from "vitest";
import {
  createManagerBodySchema,
  updateUserRoleBodySchema,
  userIdParamsSchema,
} from "../src/modules/admin/users.validation.js";

describe("admin role validation", () => {
  it("allows customer, manager, and admin promotion targets", () => {
    expect(updateUserRoleBodySchema.safeParse({ role: "manager" }).success).toBe(
      true,
    );
    expect(
      updateUserRoleBodySchema.safeParse({ role: "customer" }).success,
    ).toBe(true);
    expect(updateUserRoleBodySchema.safeParse({ role: "admin" }).success).toBe(
      true,
    );
  });

  it("rejects mass-assigned fields and malformed user identifiers", () => {
    expect(
      updateUserRoleBodySchema.safeParse({
        role: "manager",
        status: "active",
        email: "attacker@example.invalid",
      }).success,
    ).toBe(false);
    expect(userIdParamsSchema.safeParse({ userId: "" }).success).toBe(false);
  });
});

describe("manager account creation validation", () => {
  const validAccount = {
    name: "Rahim Uddin",
    email: "  RAHIM@Example.TEST ",
    password: "a-strong-password-123",
    phone: "+8801700000000",
  };

  it("accepts and normalizes a well-formed manager account", () => {
    const result = createManagerBodySchema.safeParse(validAccount);

    expect(result.success).toBe(true);
    expect(result.data?.email).toBe("rahim@example.test");
    expect(result.data?.name).toBe("Rahim Uddin");
  });

  it("rejects weak passwords, invalid emails, and mass-assigned fields", () => {
    expect(
      createManagerBodySchema.safeParse({ ...validAccount, password: "short1" })
        .success,
    ).toBe(false);
    expect(
      createManagerBodySchema.safeParse({
        ...validAccount,
        email: "not-an-email",
      }).success,
    ).toBe(false);
    expect(
      createManagerBodySchema.safeParse({ ...validAccount, role: "admin" })
        .success,
    ).toBe(false);
    expect(
      createManagerBodySchema.safeParse({
        ...validAccount,
        status: "active",
      }).success,
    ).toBe(false);
    expect(
      createManagerBodySchema.safeParse({ ...validAccount, phone: "nope" })
        .success,
    ).toBe(false);
  });
});
