import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  createLocalImageStorage,
  isLocalImagePublicId,
} from "../src/services/local-image-storage.js";
import { getSafeImageDimensions } from "../src/services/image-metadata.js";

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0y8AAAAASUVORK5CYII=",
  "base64",
);

describe("local image storage", () => {
  let directory;
  let storage;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "caterpro-upload-test-"));
    storage = createLocalImageStorage({
      directory,
      baseUrl: "http://localhost:5000",
    });
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("stores, serves, and removes an uploaded manager package image", async () => {
    const managerId = "66f000000000000000000002";
    const image = await storage.upload(onePixelPng, {
      folder: "packages",
      managerId,
      extension: "png",
      ...getSafeImageDimensions(onePixelPng),
    });

    expect(image).toMatchObject({
      publicId: expect.stringMatching(
        /^local\/packages\/66f000000000000000000002\/[a-f\d-]{36}\.png$/i,
      ),
      url: expect.stringMatching(
        /^http:\/\/localhost:5000\/uploads\/packages\/66f000000000000000000002\//,
      ),
      width: 1,
      height: 1,
      format: "png",
    });
    expect(isLocalImagePublicId(image.publicId)).toBe(true);

    const filePath = resolve(
      directory,
      ...image.publicId.slice("local/".length).split("/"),
    );
    await expect(readFile(filePath)).resolves.toEqual(onePixelPng);
    await storage.delete(image.publicId);
    await expect(readFile(filePath)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("rejects malformed or traversal image references", async () => {
    expect(isLocalImagePublicId("local/packages/../../secret.png")).toBe(
      false,
    );
    await expect(
      storage.delete("local/packages/../../secret.png"),
    ).rejects.toMatchObject({ code: "INVALID_IMAGE" });
  });

  it("rejects image data with unreadable or unsafe dimensions", () => {
    expect(getSafeImageDimensions(onePixelPng)).toEqual({
      width: 1,
      height: 1,
    });
    expect(() => getSafeImageDimensions(Buffer.from("not an image"))).toThrow(
      expect.objectContaining({ code: "INVALID_IMAGE_DIMENSIONS" }),
    );
  });
});
