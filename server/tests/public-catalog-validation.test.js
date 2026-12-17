import { describe, expect, it } from "vitest";
import {
  categoryByIdQuerySchema,
  categoryListQuerySchema,
  createCategoryBodySchema,
  updateCategoryBodySchema,
} from "../src/modules/categories/categories.validation.js";
import {
  packageIdParamsSchema,
  packageListQuerySchema,
} from "../src/modules/packages/packages.validation.js";

describe("public catalog validation", () => {
  it("applies safe category pagination and sorting defaults", () => {
    expect(categoryListQuerySchema.parse({})).toMatchObject({
      page: 1,
      limit: 20,
      activeOnly: "true",
      sort: "name",
    });
  });

  it("allows published package search filters and rejects unsafe query keys", () => {
    expect(
      packageListQuerySchema.parse({
        q: "  wedding ",
        minPrice: "1000.00",
        maxPrice: "3000",
        sort: "price_asc",
        page: "2",
        limit: "12",
      }),
    ).toMatchObject({
      q: "wedding",
      minPrice: "1000.00",
      maxPrice: "3000",
      sort: "price_asc",
      page: 2,
      limit: 12,
    });

    expect(
      packageListQuerySchema.safeParse({ $where: "return true" }).success,
    ).toBe(false);
    expect(
      packageListQuerySchema.safeParse({
        minPrice: "3000",
        maxPrice: "1000",
      }).success,
    ).toBe(false);
  });

  it("requires a valid package ObjectId", () => {
    expect(
      packageIdParamsSchema.safeParse({
        packageId: "66f000000000000000000101",
      }).success,
    ).toBe(true);
    expect(
      packageIdParamsSchema.safeParse({ packageId: "not-an-id" }).success,
    ).toBe(false);
  });

  it("allows category writes only through the defined category fields", () => {
    const category = {
      name: "Wedding",
      slug: "Wedding",
      description: "Catering for celebrations.",
    };

    expect(createCategoryBodySchema.parse(category).slug).toBe("wedding");
    expect(
      createCategoryBodySchema.safeParse({
        ...category,
        isActive: false,
      }).success,
    ).toBe(false);
    expect(
      updateCategoryBodySchema.safeParse({ $set: { isActive: false } }).success,
    ).toBe(false);
    expect(updateCategoryBodySchema.safeParse({}).success).toBe(false);
    expect(categoryByIdQuerySchema.parse({})).toEqual({
      includeInactive: "false",
    });
  });
});
