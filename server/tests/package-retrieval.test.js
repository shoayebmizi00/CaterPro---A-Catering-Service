import { beforeEach, describe, expect, it, vi } from "vitest";
import { Decimal128 } from "mongodb";

const dbState = vi.hoisted(() => ({
  collections: {},
  queries: {},
}));

vi.mock("../src/database/connection.js", () => ({
  getCollection: (name) => ({
    find: (filter, options) => {
      dbState.queries[name] = { filter, options };
      const rows = dbState.collections[name] ?? [];
      const cursor = {
        sort: () => cursor,
        limit: () => cursor,
        toArray: async () => rows,
      };
      return cursor;
    },
  }),
}));

const { retrieveGroundedPackages } = await import(
  "../src/modules/ai/package-retrieval.service.js"
);

function seed() {
  dbState.collections = {
    categories: [
      { _id: "cat1", name: "Wedding" },
      { _id: "cat2", name: "Corporate" },
    ],
    users: [{ _id: "mgr-1" }],
    packages: [
      {
        _id: "pkg-1",
        name: "Garden Feast",
        description: "Seasonal menu.",
        categoryId: "cat1",
        pricePerPerson: Decimal128.fromString("400.00"),
        minGuestCount: 30,
        maxGuestCount: 100,
        images: [
          { url: "https://cdn.example/c.jpg", sortOrder: 2 },
          { url: "http://insecure.example/b.jpg", sortOrder: 0 },
          { url: "https://cdn.example/a.jpg", sortOrder: 1 },
        ],
        menuItems: [
          { name: "Roast Chicken", description: "Main", category: "main", sortOrder: 2 },
          { name: "Soup", description: "Starter", category: "appetizer", sortOrder: 1, isVegetarian: true },
          { name: "  ", description: "ignored", category: "main", sortOrder: 0 },
        ],
      },
      {
        _id: "pkg-2",
        name: "Royal Feast",
        description: "Premium menu.",
        categoryId: "cat2",
        pricePerPerson: Decimal128.fromString("600.00"),
        minGuestCount: 30,
        maxGuestCount: 200,
        menuItems: [],
        images: [],
      },
      {
        _id: "pkg-3",
        name: "Small Gathering",
        description: "Limited capacity.",
        categoryId: "cat1",
        pricePerPerson: Decimal128.fromString("300.00"),
        minGuestCount: 10,
        maxGuestCount: 50,
        menuItems: [],
        images: [],
      },
      {
        _id: "pkg-4",
        name: "Dollar Package",
        description: "Different currency.",
        categoryId: "cat1",
        currency: "USD",
        pricePerPerson: Decimal128.fromString("50.00"),
        minGuestCount: 10,
        menuItems: [],
        images: [],
      },
      {
        _id: "pkg-5",
        name: "Broken Price",
        description: "Invalid stored price.",
        categoryId: "cat1",
        pricePerPerson: "not-a-number",
        minGuestCount: 10,
        menuItems: [],
        images: [],
      },
      {
        _id: "pkg-6",
        name: "Huge Banquet",
        description: "Too large for 80 guests.",
        categoryId: "cat2",
        pricePerPerson: Decimal128.fromString("200.00"),
        minGuestCount: 100,
        menuItems: [],
        images: [],
      },
    ],
  };
  dbState.queries = {};
}

describe("grounded package retrieval", () => {
  beforeEach(() => {
    seed();
  });

  it("queries only published, active packages from active categories and managers", async () => {
    await retrieveGroundedPackages({ guestCount: 80, budget: "40000" });

    expect(dbState.queries.categories.filter).toEqual({ isActive: true });
    expect(dbState.queries.users.filter).toEqual({
      role: "manager",
      status: "active",
    });
    expect(dbState.queries.packages.filter).toEqual({
      publicationStatus: "published",
      isActive: { $ne: false },
      categoryId: { $in: ["cat1", "cat2"] },
      managerId: { $in: ["mgr-1"] },
    });
  });

  it("calculates totals, budget fit, and guest range from stored documents", async () => {
    const packages = await retrieveGroundedPackages({
      guestCount: 80,
      budget: "40000",
    });
    const byId = Object.fromEntries(packages.map((pkg) => [pkg.id, pkg]));

    // USD price and unparseable price documents are never offered.
    expect(Object.keys(byId).sort()).toEqual([
      "pkg-1",
      "pkg-2",
      "pkg-3",
      "pkg-6",
    ]);

    expect(byId["pkg-1"]).toMatchObject({
      name: "Garden Feast",
      categoryName: "Wedding",
      currency: "BDT",
      pricePerPerson: "400.00",
      minimumGuestCount: 30,
      maxGuestCount: 100,
      estimatedTotal: "32000.00",
      fitsBudget: true,
      fitsGuestMinimum: true,
      fitsGuestMaximum: true,
    });
    expect(byId["pkg-2"]).toMatchObject({
      estimatedTotal: "48000.00",
      fitsBudget: false,
    });
    expect(byId["pkg-3"]).toMatchObject({
      maxGuestCount: 50,
      fitsGuestMaximum: false,
    });
    expect(byId["pkg-6"]).toMatchObject({
      minimumGuestCount: 100,
      fitsGuestMinimum: false,
      fitsBudget: true,
    });
  });

  it("sanitizes menu items and only exposes HTTPS images in sort order", async () => {
    const packages = await retrieveGroundedPackages({
      guestCount: 80,
      budget: "40000",
    });
    const garden = packages.find((pkg) => pkg.id === "pkg-1");

    expect(garden.menuItems).toEqual([
      {
        name: "Soup",
        description: "Starter",
        category: "Appetizer",
        isVegetarian: true,
        isIncluded: true,
      },
      {
        name: "Roast Chicken",
        description: "Main",
        category: "Main Course",
        isVegetarian: false,
        isIncluded: true,
      },
    ]);
    expect(garden.images).toEqual([
      "https://cdn.example/a.jpg",
      "https://cdn.example/c.jpg",
    ]);
  });

  it("returns no candidates when no active categories or managers exist", async () => {
    dbState.collections.categories = [];
    expect(
      await retrieveGroundedPackages({ guestCount: 80, budget: "40000" }),
    ).toEqual([]);

    seed();
    dbState.collections.users = [];
    expect(
      await retrieveGroundedPackages({ guestCount: 80, budget: "40000" }),
    ).toEqual([]);
  });
});
