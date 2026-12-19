import { beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => ({
  insertOne: vi.fn(),
}));

vi.mock("../src/database/connection.js", () => ({
  getCollection: () => ({ insertOne: database.insertOne }),
}));
vi.mock("../src/database/indexes.js", () => ({
  registerCollectionIndexes: vi.fn(),
}));

const { recordAdminAudit } = await import(
  "../src/modules/admin/audit.repository.js"
);

describe("admin audit detail redaction", () => {
  beforeEach(() => {
    database.insertOne.mockReset();
    database.insertOne.mockResolvedValue({ acknowledged: true });
  });

  it("redacts secret fields, bearer/JWT/API keys, and payment card numbers", async () => {
    const entry = await recordAdminAudit({
      actorId: "admin-id",
      action: "PAYMENT_INVESTIGATION_RECORDED",
      resourceType: "payment",
      resourceId: "payment-id",
      details: {
        accessToken: "private-token",
        nested: {
          password: "private-password",
          reason:
            "Bearer abc.def.ghi; JWT eyJabcdefghijk.abcdefghijk.abcdefghijk; card 4111 1111 1111 1111",
          providerKey: "sk_test_FAKE_TEST_KEY_123456789",
        },
      },
    });

    expect(entry.details).toMatchObject({
      accessToken: "[REDACTED]",
      nested: {
        password: "[REDACTED]",
        reason:
          "Bearer [REDACTED]; JWT [REDACTED JWT]; card [REDACTED PAYMENT CARD]",
        providerKey: "[REDACTED API KEY]",
      },
    });
    expect(JSON.stringify(database.insertOne.mock.calls[0][0])).not.toContain(
      "private-token",
    );
    expect(JSON.stringify(database.insertOne.mock.calls[0][0])).not.toContain(
      "4111 1111 1111 1111",
    );
  });

  it("does not redact ordinary identifiers or non-card numbers", async () => {
    const entry = await recordAdminAudit({
      actorId: "admin-id",
      action: "CATEGORY_UPDATED",
      resourceType: "category",
      resourceId: "category-id",
      details: {
        count: 12345,
        reason: "Updated category for 1234567890123 records.",
      },
    });

    expect(entry.details).toEqual({
      count: 12345,
      reason: "Updated category for 1234567890123 records.",
    });
  });
});
