import { describe, expect, it } from "vitest";
import { ObjectId } from "mongodb";
import { AppError } from "../src/utils/app-error.js";
import { isObjectId, toObjectId } from "../src/utils/object-id.js";

describe("ObjectId utilities", () => {
  it("accepts only canonical 24-character hexadecimal strings", () => {
    expect(isObjectId("66f000000000000000000001")).toBe(true);
    expect(isObjectId("invalid-id")).toBe(false);
    expect(isObjectId("abcdefghijkl")).toBe(false);
  });

  it("converts valid IDs and raises a safe client error for invalid IDs", () => {
    expect(toObjectId("66f000000000000000000001")).toBeInstanceOf(ObjectId);
    expect(() => toObjectId("invalid-id", "packageId")).toThrow(
      expect.objectContaining({
        statusCode: 400,
        code: "INVALID_OBJECT_ID",
      }),
    );
    expect(() => toObjectId("invalid-id", "packageId")).toThrow(AppError);
  });
});
