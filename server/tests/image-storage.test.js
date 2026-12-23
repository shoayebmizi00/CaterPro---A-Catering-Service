import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: {
    NODE_ENV: "test",
    IMGBB_API_KEY: "test-imgbb-key",
    IMGBB_TIMEOUT_MS: 15000,
    IMGBB_UPLOAD_MAX_BYTES: 5 * 1024 * 1024,
    CLOUDINARY_UPLOAD_MAX_BYTES: 5 * 1024 * 1024,
    BETTER_AUTH_URL: "http://localhost:3000",
  },
  loggerError: vi.fn(),
  cloudinaryConfig: vi.fn(),
  cloudinaryUploadStream: vi.fn(),
  cloudinaryDestroy: vi.fn(),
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
vi.mock("cloudinary", () => ({
  v2: {
    config: mocks.cloudinaryConfig,
    uploader: {
      upload_stream: mocks.cloudinaryUploadStream,
      destroy: mocks.cloudinaryDestroy,
    },
  },
}));

const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0y8AAAAASUVORK5CYII=",
  "base64",
);
const managerId = "66f000000000000000000002";
const fetchMock = vi.fn();

async function loadStorage() {
  vi.resetModules();
  return import("../src/services/image-storage.js");
}

function setCloudinaryCredentials() {
  mocks.env.CLOUDINARY_CLOUD_NAME = "caterpro-cloud";
  mocks.env.CLOUDINARY_API_KEY = "test-cloudinary-key";
  mocks.env.CLOUDINARY_API_SECRET = "test-cloudinary-secret";
}

function mockCloudinaryUploadSuccess(overrides = {}) {
  const uploaded = {
    secure_url:
      "https://res.cloudinary.com/caterpro-cloud/image/upload/example.png",
    width: 640,
    height: 480,
    format: "png",
    ...overrides,
  };
  const end = vi.fn(() => {
    const callback = mocks.cloudinaryUploadStream.mock.calls.at(-1)?.[1];
    callback?.(null, uploaded);
  });
  mocks.cloudinaryUploadStream.mockReturnValue({ end });
  return uploaded;
}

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

describe("image storage provider selection", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    mocks.loggerError.mockReset();
    mocks.cloudinaryConfig.mockReset();
    mocks.cloudinaryUploadStream.mockReset();
    mocks.cloudinaryDestroy.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    mocks.env.NODE_ENV = "test";
    mocks.env.IMGBB_API_KEY = "test-imgbb-key";
    mocks.env.IMGBB_TIMEOUT_MS = 15000;
    mocks.env.IMGBB_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
    mocks.env.CLOUDINARY_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
    delete mocks.env.CLOUDINARY_CLOUD_NAME;
    delete mocks.env.CLOUDINARY_API_KEY;
    delete mocks.env.CLOUDINARY_API_SECRET;
    delete mocks.env.CLOUDINARY_URL;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses CLOUDINARY_URL when explicit credentials are not set", async () => {
    mocks.env.CLOUDINARY_URL =
      "cloudinary://url-key:url-secret@url-cloud-name";
    mockCloudinaryUploadSuccess();
    const storage = await loadStorage();

    expect(storage.getConfiguredImageStorageProvider()).toBe("cloudinary");
    expect(mocks.cloudinaryConfig).toHaveBeenCalledWith({
      cloud_name: "url-cloud-name",
      api_key: "url-key",
      api_secret: "url-secret",
      secure: true,
    });
    expect(storage.getImageStorageHealth()).toEqual({
      status: "configured",
      provider: "cloudinary",
    });
  });

  it("prefers explicit credentials over CLOUDINARY_URL", async () => {
    setCloudinaryCredentials();
    mocks.env.CLOUDINARY_URL =
      "cloudinary://url-key:url-secret@url-cloud-name";
    mockCloudinaryUploadSuccess();
    const storage = await loadStorage();

    expect(storage.getConfiguredImageStorageProvider()).toBe("cloudinary");
    expect(mocks.cloudinaryConfig).toHaveBeenCalledWith({
      cloud_name: "caterpro-cloud",
      api_key: "test-cloudinary-key",
      api_secret: "test-cloudinary-secret",
      secure: true,
    });
  });

  it("prefers Cloudinary when its credentials are configured", async () => {
    setCloudinaryCredentials();
    mocks.env.CLOUDINARY_UPLOAD_MAX_BYTES = 8 * 1024 * 1024;
    const uploaded = mockCloudinaryUploadSuccess();
    const storage = await loadStorage();

    expect(storage.getConfiguredImageStorageProvider()).toBe("cloudinary");
    expect(storage.isImageStorageConfigured()).toBe(true);
    expect(storage.getImageUploadMaxBytes()).toBe(8 * 1024 * 1024);
    expect(mocks.cloudinaryConfig).toHaveBeenCalledWith({
      cloud_name: "caterpro-cloud",
      api_key: "test-cloudinary-key",
      api_secret: "test-cloudinary-secret",
      secure: true,
    });

    const image = await storage.uploadPackageImage(onePixelPng, managerId, {
      extension: "png",
      width: 1,
      height: 1,
    });

    expect(image).toMatchObject({
      publicId: expect.stringMatching(
        /^caterpro\/packages\/66f000000000000000000002\/[a-f\d-]{36}$/i,
      ),
      url: uploaded.secure_url,
      width: 640,
      height: 480,
      format: "png",
    });
    expect(storage.isPackageImageStorageAvailable()).toBe(true);

    const [options] = mocks.cloudinaryUploadStream.mock.calls[0];
    expect(options).toEqual({
      public_id: image.publicId,
      overwrite: false,
      resource_type: "image",
      unique_filename: false,
    });
    expect(mocks.cloudinaryUploadStream.mock.results[0].value.end).toHaveBeenCalledWith(
      onePixelPng,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stores profile and business images with Cloudinary namespaces", async () => {
    setCloudinaryCredentials();
    mockCloudinaryUploadSuccess();
    const storage = await loadStorage();

    await expect(
      storage.uploadProfileImage(onePixelPng, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).resolves.toEqual({
      publicId: expect.stringMatching(/^caterpro\/profiles\/[a-f\d-]{36}$/i),
      url: "https://res.cloudinary.com/caterpro-cloud/image/upload/example.png",
    });

    await expect(
      storage.uploadBusinessProfileImage(onePixelPng, managerId, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).resolves.toEqual({
      publicId: expect.stringMatching(
        /^caterpro\/business-profiles\/66f000000000000000000002\/[a-f\d-]{36}$/i,
      ),
      url: "https://res.cloudinary.com/caterpro-cloud/image/upload/example.png",
    });
    expect(mocks.cloudinaryUploadStream).toHaveBeenCalledTimes(2);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects failed Cloudinary API responses and unsupported secure URLs", async () => {
    setCloudinaryCredentials();
    const storage = await loadStorage();

    mocks.cloudinaryUploadStream.mockImplementation((_options, callback) => ({
      end: () => callback(new Error("Cloudinary upload failed")),
    }));

    await expect(
      storage.uploadPackageImage(onePixelPng, managerId, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "IMAGE_UPLOAD_FAILED",
    });
    expect(mocks.loggerError).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "cloudinary" }),
      "Cloudinary package image upload failed",
    );

    mockCloudinaryUploadSuccess({
      secure_url: "https://images.example.test/example.png",
    });
    await expect(
      storage.uploadProfileImage(onePixelPng, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "IMAGE_UPLOAD_FAILED",
    });
  });

  it("deletes Cloudinary assets and treats not found as already cleaned up", async () => {
    setCloudinaryCredentials();
    const storage = await loadStorage();
    const publicId =
      "caterpro/packages/66f000000000000000000002/8d4edb36-5d6e-4e16-a3df-2ca68f193856";

    mocks.cloudinaryDestroy.mockResolvedValueOnce({ result: "ok" });
    await expect(storage.deletePackageImage(publicId)).resolves.toBeUndefined();
    expect(mocks.cloudinaryDestroy).toHaveBeenCalledWith(publicId, {
      resource_type: "image",
      invalidate: true,
    });

    mocks.cloudinaryDestroy.mockResolvedValueOnce({ result: "not found" });
    await expect(storage.deleteProfileImage("caterpro/profiles/example")).resolves.toBeUndefined();

    mocks.cloudinaryDestroy.mockResolvedValueOnce({ result: "error" });
    await expect(storage.deletePackageImage(publicId)).rejects.toMatchObject({
      statusCode: 502,
      code: "IMAGE_DELETE_FAILED",
    });
  });

  it("fails production uploads clearly when no provider is configured", async () => {
    mocks.env.NODE_ENV = "production";
    delete mocks.env.IMGBB_API_KEY;

    const storage = await loadStorage();

    expect(storage.getConfiguredImageStorageProvider()).toBeNull();
    expect(storage.isImageStorageConfigured()).toBe(false);
    expect(storage.isPackageImageStorageAvailable()).toBe(false);
    expect(storage.getImageStorageHealth()).toEqual({
      status: "not_configured",
      provider: null,
    });
    await expect(
      storage.uploadPackageImage(onePixelPng, managerId, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: "IMAGE_STORAGE_UNAVAILABLE",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.cloudinaryUploadStream).not.toHaveBeenCalled();
  });

  it("reports Cloudinary health without exposing credentials", async () => {
    setCloudinaryCredentials();
    const storage = await loadStorage();

    expect(storage.getImageStorageHealth()).toEqual({
      status: "configured",
      provider: "cloudinary",
    });
  });

  it("reports local storage in development when no provider is configured", async () => {
    mocks.env.NODE_ENV = "development";
    delete mocks.env.IMGBB_API_KEY;
    const storage = await loadStorage();

    expect(storage.getImageStorageHealth()).toEqual({
      status: "configured",
      provider: "local",
    });
  });
});

describe("ImgBB image storage fallback", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    mocks.loggerError.mockReset();
    mocks.cloudinaryConfig.mockReset();
    mocks.cloudinaryUploadStream.mockReset();
    mocks.cloudinaryDestroy.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    mocks.env.NODE_ENV = "test";
    mocks.env.IMGBB_API_KEY = "test-imgbb-key";
    mocks.env.IMGBB_TIMEOUT_MS = 15000;
    mocks.env.IMGBB_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
    delete mocks.env.CLOUDINARY_CLOUD_NAME;
    delete mocks.env.CLOUDINARY_API_KEY;
    delete mocks.env.CLOUDINARY_API_SECRET;
    delete mocks.env.CLOUDINARY_URL;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uploads package images to ImgBB and returns owned metadata", async () => {
    fetchMock.mockResolvedValue(imgbbSuccess());
    const storage = await loadStorage();

    const image = await storage.uploadPackageImage(onePixelPng, managerId, {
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
    expect(storage.getConfiguredImageStorageProvider()).toBe("imgbb");
    expect(storage.isImageStorageConfigured()).toBe(true);
    expect(storage.isPackageImageStorageAvailable()).toBe(true);
    expect(mocks.cloudinaryConfig).not.toHaveBeenCalled();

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
    const storage = await loadStorage();

    await expect(
      storage.uploadProfileImage(onePixelPng, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).resolves.toEqual({
      publicId: expect.stringMatching(/^imgbb\/profiles\/[a-f\d-]{36}$/i),
      url: "https://i.ibb.co/example/example.png",
    });

    await expect(
      storage.uploadBusinessProfileImage(onePixelPng, managerId, {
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
    const storage = await loadStorage();

    await expect(
      storage.uploadPackageImage(onePixelPng, managerId, {
        extension: "png",
        width: 1,
        height: 1,
      }),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: "IMAGE_UPLOAD_FAILED",
    });
    expect(mocks.loggerError).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "imgbb" }),
      "ImgBB package image upload failed",
    );
  });

  it("rejects ImgBB responses that point at unsupported origins", async () => {
    fetchMock.mockResolvedValue(
      imgbbSuccess("https://images.example.test/example.png"),
    );
    const storage = await loadStorage();

    await expect(
      storage.uploadProfileImage(onePixelPng, {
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
    const storage = await loadStorage();

    await expect(
      storage.deletePackageImage(
        "imgbb/packages/66f000000000000000000002/8d4edb36-5d6e-4e16-a3df-2ca68f193856",
      ),
    ).resolves.toBeUndefined();
    await expect(
      storage.deleteProfileImage("imgbb/profiles/example"),
    ).resolves.toBeUndefined();
    await expect(
      storage.deleteBusinessProfileImage(
        "imgbb/business-profiles/66f000000000000000000002/example",
      ),
    ).resolves.toBeUndefined();
    expect(mocks.cloudinaryDestroy).not.toHaveBeenCalled();
  });
});
