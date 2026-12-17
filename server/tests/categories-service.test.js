import { beforeEach, describe, expect, it, vi } from "vitest";

const repository = vi.hoisted(() => ({
  insertCategory: vi.fn(),
  updateCategory: vi.fn(),
  deactivateCategory: vi.fn(),
  findCategoryById: vi.fn(),
  listCategories: vi.fn(),
}));

vi.mock("../src/modules/categories/categories.repository.js", () => repository);

const { createCategory, editCategory } = await import(
  "../src/modules/categories/categories.service.js"
);

describe("category service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports duplicate slugs consistently for create and update", async () => {
    repository.insertCategory.mockRejectedValue({ code: 11000 });
    repository.updateCategory.mockRejectedValue({ code: 11000 });

    await expect(
      createCategory({ name: "Wedding", slug: "wedding" }, "admin-id"),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: "DUPLICATE_CATEGORY_SLUG",
    });
    await expect(
      editCategory("66f000000000000000000001", { slug: "wedding" }, "admin-id"),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: "DUPLICATE_CATEGORY_SLUG",
    });
  });
});
