import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const cursor = {
    sort: vi.fn(),
    skip: vi.fn(),
    limit: vi.fn(),
    toArray: vi.fn(),
  };
  cursor.sort.mockReturnValue(cursor);
  cursor.skip.mockReturnValue(cursor);
  cursor.limit.mockReturnValue(cursor);
  return {
    cursor,
    collection: {
      find: vi.fn(() => cursor),
      countDocuments: vi.fn(),
    },
    getCollection: vi.fn(),
  };
});

vi.mock("../src/database/connection.js", () => ({
  getCollection: mocks.getCollection,
}));

const { listCustomerBookings } = await import(
  "../src/modules/bookings/bookings.repository.js"
);

describe("customer booking search", () => {
  beforeEach(() => {
    mocks.getCollection.mockReturnValue(mocks.collection);
    mocks.cursor.toArray.mockResolvedValue([]);
    mocks.collection.countDocuments.mockResolvedValue(0);
    mocks.collection.find.mockClear();
  });

  it("escapes regular-expression metacharacters and scopes search to its owner", async () => {
    await listCustomerBookings("customer-one", {
      page: 1,
      limit: 10,
      q: ".*[feast]",
    });

    expect(mocks.collection.find).toHaveBeenCalledWith({
      customerId: "customer-one",
      "packageSnapshot.name": {
        $regex: "\\.\\*\\[feast\\]",
        $options: "i",
      },
    });
  });
});
