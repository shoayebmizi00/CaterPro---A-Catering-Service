import { describe, expect, it } from "vitest";
import { parseCloudinaryUrl } from "../src/utils/cloudinary-url.js";

describe("Cloudinary URL parsing", () => {
  it("extracts API credentials from a cloudinary:// URL", () => {
    expect(
      parseCloudinaryUrl(
        "cloudinary://sample-api-key:secret-value@sample-cloud",
      ),
    ).toEqual({
      cloudName: "sample-cloud",
      apiKey: "sample-api-key",
      apiSecret: "secret-value",
    });
  });

  it("decodes percent-encoded credentials and accepts a trailing slash", () => {
    expect(
      parseCloudinaryUrl(
        "cloudinary://api%20key:secret%2Fvalue@sample-cloud/",
      ),
    ).toEqual({
      cloudName: "sample-cloud",
      apiKey: "api key",
      apiSecret: "secret/value",
    });
  });

  it.each([
    undefined,
    "",
    "https://sample-cloud.cloudinary.com",
    "cloudinary://sample-cloud",
    "cloudinary://key@sample-cloud",
    "cloudinary://key:secret@",
    "cloudinary://key:secret@sample-cloud/path",
    "cloudinary://key:secret@sample-cloud?query=1",
    "not a url",
  ])("rejects invalid value %s", (value) => {
    expect(parseCloudinaryUrl(value)).toBeNull();
  });
});
