import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: {
    NODE_ENV: "test",
    IMGBB_API_KEY: "test-imgbb-key",
    IMGBB_TIMEOUT_MS: 15000,
    BETTER_AUTH_URL: "http://localhost:3000",
  },
  loggerError: vi.fn(),
}));

vi.mock("../src/config/env.js", () => ({ env: mocks.env }));
vi.mock("../src/config/logger.js", () => ({
  logger: {
    debug: vi.fn(),
    error: mocks.loggerError,
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0y8AAAAASUVORK5CYII=",
  "base64",
);

const fetchMock = vi.fn();

function imgbbSuccess(url = "https://i.ibb.co/example/example.png") {
  return {
    ok: true,
    json: async () => ({
      success: true,
      status: 200,
      data: {
        id: "example",
        url,
        display_url: url,
      },
    }),
  };
}

const {
  deleteBusinessProfileImage,
  deletePackageImage,
  deleteProfileImage,
  isImageStorageConfigured,
  isPackageImageStorageAvailable,
  uploadBusinessProfileImage,
  uploadPackageImage,
  uploadProfileImage,
} = await import("../src/services/image-storage.js");

describe("ImgBB image storage", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    mocks.loggerError.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uploads package images to ImgBB and returns owned metadata", async () => {
    fetchMock.mockResolvedValue(imgbbSuccess());
    const managerId = "66f000000000000000000002";

    const image = await uploadPackageImage(onePixelPng, managerId, {
      extension: "png",
      width: 1,
      height: 1,
    });

    expect(image).toMatchObject({
      publicId: expect.stringMatching(
        /^imgbb\/packages\/66f000000000000000000002\/[a-f\d-]{36}$/i,
      ),
      url: "https://i.ibb.co/example/example.png",
      width: 1,
      height: 1,
      format: "png",
    });
    expect(isImageStorageConfigured()).toBe(true);
    expect(isPackageImageStorageAvailable()).toBe(true);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [uploadUrl, options] = fetchMock.mock.calls[0];
    expect(uploadUrl).toBeInstanceOf(URL);
    expect(uploadUrl.origin).toBe("https://api.imgbb.com");
    expect(uploadUrl.pathname).toBe("/1/upload");
    expect(uploadUrl.searchParams.get("key")).toBe("test-imgbb-key");
    expect(options.method).toBe("POST");
    expect(options.body).toBeInstanceOf(FormData);
    expect(options.body.get("image")).toBe(onePixelPng.toString("base64"));
    expect(options.body.get("name")).toMatch(/\.png$/);
    expect(options.signal).toBeDefined();
  });

  it("stores profile and business images under their own ImgBB namespaces", async () => {
    fetchMock.mockResolvedValue(imgbbSuccess());

    await expect(
      uploadProfileImage(onePixelPng, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).resolves.toEqual({
      publicId: expect.stringMatching(/^imgbb\/profiles\/[a-f\d-]{36}$/i),
      url: "https://i.ibb.co/example/example.png",
    });

    await expect(
      uploadBusinessProfileImage(onePixelPng, "66f000000000000000000002", {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).resolves.toEqual({
      publicId: expect.stringMatching(
        /^imgbb\/business-profiles\/66f000000000000000000002\/[a-f\d-]{36}$/i,
      ),
      url: "https://i.ibb.co/example/example.png",
    });
  });

  it("rejects failed ImgBB API responses without recording image details", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ success: false, status: 400 }),
    });

    await expect(
      uploadPackageImage(onePixelPng, "66f000000000000000000002", {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "IMAGE_UPLOAD_FAILED",
    });
    expect(mocks.loggerError).toHaveBeenCalledOnce();
  });

  it("rejects ImgBB responses that point at unsupported origins", async () => {
    fetchMock.mockResolvedValue(
      imgbbSuccess("https://images.example.test/example.png"),
    );

    await expect(
      uploadProfileImage(onePixelPng, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "IMAGE_UPLOAD_FAILED",
    });
  });

  it("treats remote deletion as a safe no-op because ImgBB has no delete API", async () => {
    await expect(
      deletePackageImage(
        "imgbb/packages/66f000000000000000000002/8d4edb36-5d6e-4e16-a3df-2ca68f193856",
      ),
    ).resolves.toBeUndefined();
    await expect(deleteProfileImage("imgbb/profiles/example")).resolves.toBeUndefined();
    await expect(
      deleteBusinessProfileImage(
        "imgbb/business-profiles/66f000000000000000000002/example",
      ),
    ).resolves.toBeUndefined();
  });

  it("fails production uploads clearly when IMGBB_API_KEY is missing", async () => {
    const originalNodeEnv = mocks.env.NODE_ENV;
    const originalKey = mocks.env.IMGBB_API_KEY;
    mocks.env.NODE_ENV = "production";
    delete mocks.env.IMGBB_API_KEY;
    vi.resetModules();
    try {
      const storage = await import("../src/services/image-storage.js");
      expect(storage.isPackageImageStorageAvailable()).toBe(false);
      await expect(
        storage.uploadPackageImage(onePixelPng, "66f000000000000000000002", {
          extension: "png",
          width: 1,
          height: 1,
        }),
      ).rejects.toMatchObject({
        statusCode: 503,
        code: "IMAGE_STORAGE_UNAVAILABLE",
      });
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      mocks.env.NODE_ENV = originalNodeEnv;
      mocks.env.IMGBB_API_KEY = originalKey;
      vi.resetModules();
    }
  });
});
