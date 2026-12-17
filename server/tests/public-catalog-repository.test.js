import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal128, ObjectId } from "mongodb";

const { getCollection } = vi.hoisted(() => ({
  getCollection: vi.fn(),
}));

vi.mock("../src/database/connection.js", () => ({ getCollection }));

const { listPublishedPackages } = await import(
  "../src/modules/public-catalog/public-catalog.repository.js"
);

function createCursor(documents) {
  const cursor = {
    sort: vi.fn(() => cursor),
    skip: vi.fn(() => cursor),
    limit: vi.fn(() => cursor),
    toArray: vi.fn().mockResolvedValue(documents),
  };
  return cursor;
}

describe("public catalog repository", () => {
  beforeEach(() => {
    getCollection.mockReset();
  });

  it("searches only published packages and maps their public category", async () => {
    const categoryId = new ObjectId();
    const packageId = new ObjectId();
    const category = {
      _id: categoryId,
      name: "Wedding",
      slug: "wedding",
    };
    const packageDocument = {
      _id: packageId,
      categoryId,
      name: "Garden Feast",
      slug: "garden-feast",
      description: "Seasonal catering for a wedding reception.",
      images: [],
      pricePerPerson: Decimal128.fromString("1850.00"),
      currency: "BDT",
      minGuestCount: 40,
      maxGuestCount: null,
      isFeatured: true,
    };
    const packageCursor = createCursor([packageDocument]);
    const categoryCursor = createCursor([category]);
    const packages = {
      find: vi.fn(() => packageCursor),
      countDocuments: vi.fn().mockResolvedValue(1),
    };
    const categories = { find: vi.fn(() => categoryCursor) };
    getCollection.mockImplementation((name) =>
      name === "packages" ? packages : categories,
    );

    const result = await listPublishedPackages({
      page: 1,
      limit: 12,
      q: "wedding.*",
      categoryId: String(categoryId),
      minPrice: "1000",
      maxPrice: "3000",
      sort: "featured",
    });

    const [filter] = packages.find.mock.calls[0];
    expect(filter).toMatchObject({
      publicationStatus: "published",
      name: { $regex: "wedding\\.\\*", $options: "i" },
      categoryId,
    });
    expect(filter.pricePerPerson.$gte.toString()).toBe("1000");
    expect(filter.pricePerPerson.$lte.toString()).toBe("3000");
    expect(result.data[0]).toMatchObject({
      id: String(packageId),
      name: "Garden Feast",
      pricePerPerson: "1850.00",
      isFeatured: true,
      category: { id: String(categoryId), name: "Wedding" },
    });
    expect(result.meta).toMatchObject({ total: 1, totalPages: 1 });
  });
});
