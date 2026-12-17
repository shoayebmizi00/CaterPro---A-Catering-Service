import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal128, ObjectId } from "mongodb";

const { getCollection } = vi.hoisted(() => ({
  getCollection: vi.fn(),
}));

vi.mock("../src/database/connection.js", () => ({ getCollection }));

const { findPublishedPackageById, listPublishedPackages } =
  await import("../src/modules/packages/packages.repository.js");

function createCursor(documents) {
  const cursor = {
    sort: vi.fn(() => cursor),
    skip: vi.fn(() => cursor),
    limit: vi.fn(() => cursor),
    toArray: vi.fn().mockResolvedValue(documents),
  };
  return cursor;
}

function createCollections({ categoryId, category, packageDocument }) {
  const packageCursor = createCursor(packageDocument ? [packageDocument] : []);
  const activeCategoryCursor = createCursor([{ _id: categoryId }]);
  const publicCategoryCursor = createCursor(category ? [category] : []);
  const managerId = packageDocument?.managerId ?? new ObjectId().toHexString();
  const managerCursor = createCursor([{ _id: new ObjectId(managerId) }]);
  const packages = {
    find: vi.fn(() => packageCursor),
    countDocuments: vi.fn().mockResolvedValue(packageDocument ? 25 : 0),
    findOne: vi.fn().mockResolvedValue(packageDocument ?? null),
  };
  const categories = {
    find: vi.fn((filter) =>
      filter._id ? publicCategoryCursor : activeCategoryCursor,
    ),
    findOne: vi.fn().mockResolvedValue(category ?? null),
  };
  const users = {
    find: vi.fn(() => managerCursor),
    findOne: vi.fn().mockResolvedValue({
      name: "CaterPro Partner",
      image: null,
      role: "manager",
      status: "active",
      businessProfile: {
        name: "Garden Kitchen",
        description: "Seasonal catering.",
        imageUrl: null,
      },
    }),
  };

  getCollection.mockImplementation((name) => {
    if (name === "packages") return packages;
    if (name === "categories") return categories;
    return users;
  });

  return { categories, packages, users, packageCursor };
}

describe("public catalog repository", () => {
  beforeEach(() => {
    getCollection.mockReset();
  });

  it("applies safe search, active references, price, sort, and pagination in MongoDB", async () => {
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
      managerId: "65f000000000000000000001",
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
    const { categories, packages, users, packageCursor } = createCollections({
      categoryId,
      category,
      packageDocument,
    });

    const result = await listPublishedPackages({
      page: 2,
      limit: 12,
      q: "wedding.*",
      categoryId: String(categoryId),
      minPrice: "1000",
      maxPrice: "3000",
      sort: "price_asc",
    });

    const [filter] = packages.find.mock.calls[0];
    expect(filter).toMatchObject({
      publicationStatus: "published",
      isActive: { $ne: false },
      name: { $regex: "wedding\\.\\*", $options: "i" },
      categoryId,
      managerId: { $in: ["65f000000000000000000001"] },
    });
    expect(categories.findOne.mock.calls[0][0]).toEqual({
      _id: categoryId,
      isActive: true,
    });
    expect(users.find.mock.calls[0][0]).toEqual({
      role: "manager",
      status: "active",
    });
    expect(filter.pricePerPerson.$gte.toString()).toBe("1000");
    expect(filter.pricePerPerson.$lte.toString()).toBe("3000");
    expect(packageCursor.sort).toHaveBeenCalledWith({
      pricePerPerson: 1,
      _id: 1,
    });
    expect(packageCursor.skip).toHaveBeenCalledWith(12);
    expect(packageCursor.limit).toHaveBeenCalledWith(12);
    expect(result.data[0]).toMatchObject({
      id: String(packageId),
      name: "Garden Feast",
      pricePerPerson: "1850.00",
      isFeatured: true,
      category: { id: String(categoryId), name: "Wedding" },
    });
    expect(result.meta).toMatchObject({
      page: 2,
      limit: 12,
      total: 25,
      totalPages: 3,
    });
  });

  it("restricts the featured endpoint query to featured packages", async () => {
    const categoryId = new ObjectId();
    const { packages } = createCollections({
      categoryId,
      category: { _id: categoryId, name: "Wedding", slug: "wedding" },
      packageDocument: null,
    });

    await listPublishedPackages(
      { page: 1, limit: 12, sort: "featured" },
      { featuredOnly: true },
    );

    expect(packages.find.mock.calls[0][0]).toMatchObject({
      publicationStatus: "published",
      isFeatured: true,
    });
  });

  it("hides published packages when their category or manager is inactive", async () => {
    const categoryId = new ObjectId();
    const packageDocument = {
      _id: new ObjectId(),
      categoryId,
      managerId: "65f000000000000000000001",
      publicationStatus: "published",
      menuItems: [],
    };
    const { users } = createCollections({
      categoryId,
      category: { _id: categoryId, name: "Wedding", slug: "wedding" },
      packageDocument,
    });
    users.findOne.mockResolvedValue(null);

    await expect(
      findPublishedPackageById(String(packageDocument._id)),
    ).resolves.toBeNull();
  });

  it("returns menu and business details only from active references", async () => {
    const categoryId = new ObjectId();
    const packageDocument = {
      _id: new ObjectId(),
      categoryId,
      managerId: "65f000000000000000000001",
      publicationStatus: "published",
      name: "Garden Feast",
      slug: "garden-feast",
      description: "Seasonal catering.",
      pricePerPerson: Decimal128.fromString("1850.00"),
      minGuestCount: 40,
      images: [],
      menuItems: [
        {
          name: "Roasted vegetables",
          description: "Seasonal vegetables.",
          isIncluded: true,
        },
      ],
    };
    const { categories, users } = createCollections({
      categoryId,
      category: { _id: categoryId, name: "Wedding", slug: "wedding" },
      packageDocument,
    });

    const result = await findPublishedPackageById(String(packageDocument._id));

    expect(categories.findOne.mock.calls[0][0]).toMatchObject({
      _id: categoryId,
      isActive: true,
    });
    expect(users.findOne.mock.calls[0][0]).toMatchObject({
      role: "manager",
      status: "active",
    });
    expect(result).toMatchObject({
      manager: {
        name: "CaterPro Partner",
        businessProfile: { name: "Garden Kitchen" },
      },
      menuItems: [{ name: "Roasted vegetables", isIncluded: true }],
    });
  });
});
