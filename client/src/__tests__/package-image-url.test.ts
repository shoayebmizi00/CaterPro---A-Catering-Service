import { describe, expect, it } from "vitest";
import { apiBaseUrl, authBaseUrl } from "@/lib/api-config";
import {
  getNextImageSrc,
  isLocalUploadUrl,
  isSupportedImageUrl,
} from "@/lib/image-url";

describe("supported package image URLs", () => {
  it("accepts Cloudinary and trusted local uploads only", () => {
    expect(
      isSupportedImageUrl(
        "https://res.cloudinary.com/caterpro/image/upload/example.png",
      ),
    ).toBe(true);

    const apiOrigin = new URL(apiBaseUrl).origin;
    const authOrigin = new URL(authBaseUrl).origin;
    for (const origin of [apiOrigin, authOrigin]) {
      const localUrl = `${origin}/uploads/packages/example.png`;
      expect(isSupportedImageUrl(localUrl)).toBe(true);
      expect(isLocalUploadUrl(localUrl)).toBe(true);
    }
    expect(
      isSupportedImageUrl("https://images.example.test/uploads/example.png"),
    ).toBe(false);
    expect(
      isSupportedImageUrl(`${apiOrigin}/uploads/private/example.png`),
    ).toBe(false);
    expect(
      isLocalUploadUrl(
        "https://res.cloudinary.com/caterpro/image/upload/example.png",
      ),
    ).toBe(false);
  });

  it("routes trusted local uploads through Next image optimization", () => {
    const apiOrigin = new URL(apiBaseUrl).origin;
    const localUpload = `${apiOrigin}/uploads/packages/example.png`;
    expect(getNextImageSrc(localUpload)).toBe("/uploads/packages/example.png");

    const cloudinary =
      "https://res.cloudinary.com/caterpro/image/upload/example.png";
    expect(getNextImageSrc(cloudinary)).toBe(cloudinary);
  });
});
