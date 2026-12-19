import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";

const { getCollection } = vi.hoisted(() => ({
  getCollection: vi.fn(),
}));

vi.mock("../src/database/connection.js", () => ({ getCollection }));

const {
  deactivateCategory,
  findCategoryById,
  listCategories,
  seedDevelopmentCategories,
} = await import("../src/modules/categories/categories.repository.js");

function createCursor(documents) {
  const cursor = {
    sort: vi.fn(() => cursor),
    skip: vi.fn(() => cursor),
    limit: vi.fn(() => cursor),
    toArray: vi.fn().mockResolvedValue(documents),
  };
  return cursor;
}

describe("category repository", () => {
  beforeEach(() => {
    getCollection.mockReset();
  });

  it("filters active categories and paginates in MongoDB", async () => {
    const category = {
      _id: new ObjectId(),
      name: "Wedding",
      slug: "wedding",
      isActive: true,
    };
    const cursor = createCursor([category]);
    const collection = {
      find: vi.fn(() => cursor),
      countDocuments: vi.fn().mockResolvedValue(25),
    };
    getCollection.mockReturnValue(collection);

    const result = await listCategories({
      page: 2,
      limit: 10,
      activeOnly: "true",
      sort: "name",
    });

    expect(collection.find.mock.calls[0][0]).toEqual({ isActive: true });
    expect(cursor.sort).toHaveBeenCalledWith({ name: 1, _id: 1 });
    expect(cursor.skip).toHaveBeenCalledWith(10);
    expect(cursor.limit).toHaveBeenCalledWith(10);
    expect(result.data[0].id).toBe(String(category._id));
    expect(result.meta).toMatchObject({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
    });
  });

  it("allows explicit inactive lookup only when requested", async () => {
    const categoryId = new ObjectId();
    const findOne = vi.fn().mockResolvedValue({
      _id: categoryId,
      name: "Archived",
      slug: "archived",
      isActive: false,
    });
    getCollection.mockReturnValue({ findOne });

    await findCategoryById(String(categoryId), { includeInactive: true });

    expect(findOne.mock.calls[0][0]).toEqual({ _id: categoryId });
  });

  it("deactivates instead of deleting a category referenced by packages", async () => {
    const categoryId = new ObjectId();
    const findOneAndUpdate = vi.fn().mockResolvedValue({
      _id: categoryId,
      name: "Wedding",
      slug: "wedding",
      isActive: false,
    });
    getCollection.mockReturnValue({ findOneAndUpdate });

    const category = await deactivateCategory(String(categoryId));

    expect(findOneAndUpdate.mock.calls[0][0]).toEqual({ _id: categoryId });
    expect(findOneAndUpdate.mock.calls[0][1].$set).toMatchObject({
      isActive: false,
    });
    expect(category.isActive).toBe(false);
    expect(getCollection).not.toHaveBeenCalledWith("packages");
  });

  it("adds the documented development categories only to an empty collection", async () => {
    const updateOne = vi.fn().mockResolvedValue({ upsertedCount: 1 });
    const collection = {
      countDocuments: vi.fn().mockResolvedValue(0),
      updateOne,
    };
    getCollection.mockReturnValue(collection);

    await expect(seedDevelopmentCategories()).resolves.toBe(5);

    expect(collection.countDocuments).toHaveBeenCalledWith({});
    expect(updateOne).toHaveBeenCalledTimes(5);
    expect(updateOne).toHaveBeenCalledWith(
      { slug: "wedding" },
      expect.objectContaining({
        $setOnInsert: expect.objectContaining({
          name: "Wedding",
          isActive: true,
        }),
      }),
      { upsert: true },
    );
  });

  it("does not restore seeded categories after categories already exist", async () => {
    const collection = {
      countDocuments: vi.fn().mockResolvedValue(2),
      updateOne: vi.fn(),
    };
    getCollection.mockReturnValue(collection);

    await expect(seedDevelopmentCategories()).resolves.toBe(0);
    expect(collection.updateOne).not.toHaveBeenCalled();
  });
});
