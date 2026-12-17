import { describe, expect, it } from "vitest";
import {
  categoryListQuerySchema,
  packageIdParamsSchema,
  packageListQuerySchema,
} from "../src/modules/public-catalog/public-catalog.validation.js";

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
      packageListQuerySchema.safeParse({ "$where": "return true" }).success,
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
});
