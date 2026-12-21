import { describe, expect, it, vi } from "vitest";

vi.mock("../src/config/logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn() },
}));

const { initializeIndexes, registerCollectionIndexes } = await import(
  "../src/database/indexes.js"
);

const collectionName = "index_migration_test";
const requestedIndexes = [
  {
    key: { bookingId: 1 },
    name: "one_active_payment_per_booking",
    unique: true,
    partialFilterExpression: {
      paymentStatus: { $in: ["Initiated", "PendingVerification"] },
    },
  },
];

registerCollectionIndexes(collectionName, requestedIndexes);

describe("MongoDB index initialization", () => {
  it("replaces an existing index whose definition changed", async () => {
    const collection = {
      createIndexes: vi
        .fn()
        .mockRejectedValueOnce({ code: 86 })
        .mockResolvedValueOnce(undefined),
      listIndexes: vi.fn(() => ({
        toArray: vi.fn().mockResolvedValue([
          {
            key: { bookingId: 1 },
            name: "one_active_payment_per_booking",
            unique: true,
            partialFilterExpression: {
              paymentStatus: {
                $in: ["Initiated", "PendingVerification", "Paid"],
              },
            },
          },
        ]),
      })),
      dropIndex: vi.fn().mockResolvedValue(undefined),
    };
    const database = { collection: vi.fn(() => collection) };

    await initializeIndexes(database);

    expect(collection.dropIndex).toHaveBeenCalledWith(
      "one_active_payment_per_booking",
    );
    expect(collection.createIndexes).toHaveBeenCalledTimes(2);
    expect(collection.createIndexes).toHaveBeenLastCalledWith(requestedIndexes);
  });

  it("does not drop indexes for unrelated initialization failures", async () => {
    const failure = { code: 11000 };
    const collection = {
      createIndexes: vi.fn().mockRejectedValue(failure),
      listIndexes: vi.fn(),
      dropIndex: vi.fn(),
    };
    const database = { collection: vi.fn(() => collection) };

    await expect(initializeIndexes(database)).rejects.toBe(failure);
    expect(collection.dropIndex).not.toHaveBeenCalled();
  });
});
