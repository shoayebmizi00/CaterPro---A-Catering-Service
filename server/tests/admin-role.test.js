import { describe, expect, it } from "vitest";
import {
  updateUserRoleBodySchema,
  userIdParamsSchema,
} from "../src/modules/admin/users.validation.js";

describe("admin role validation", () => {
  it("allows only customer and manager roles", () => {
    expect(updateUserRoleBodySchema.safeParse({ role: "manager" }).success).toBe(
      true,
    );
    expect(updateUserRoleBodySchema.safeParse({ role: "customer" }).success).toBe(
      true,
    );
    expect(updateUserRoleBodySchema.safeParse({ role: "admin" }).success).toBe(
      false,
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
