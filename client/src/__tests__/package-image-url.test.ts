import { describe, expect, it } from "vitest";
import { apiBaseUrl } from "@/lib/api-config";
import { isSupportedImageUrl } from "@/features/public-catalog/api";

describe("supported package image URLs", () => {
  it("accepts Cloudinary and local API uploads only", () => {
    expect(
      isSupportedImageUrl(
        "https://res.cloudinary.com/caterpro/image/upload/example.png",
      ),
    ).toBe(true);

    const apiOrigin = new URL(apiBaseUrl).origin;
    expect(
      isSupportedImageUrl(`${apiOrigin}/uploads/packages/example.png`),
    ).toBe(true);
    expect(
      isSupportedImageUrl("https://images.example.test/uploads/example.png"),
    ).toBe(false);
    expect(
      isSupportedImageUrl(`${apiOrigin}/uploads/private/example.png`),
    ).toBe(false);
  });
});
