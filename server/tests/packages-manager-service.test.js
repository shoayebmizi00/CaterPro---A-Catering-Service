import { beforeEach, describe, expect, it, vi } from "vitest";
import { ObjectId } from "mongodb";
import { AppError } from "../src/utils/app-error.js";

const mocks = vi.hoisted(() => ({
  archiveManagerPackage: vi.fn(),
  createNotificationEvent: vi.fn(),
  deletePackageImage: vi.fn(),
  findActivePackageCategory: vi.fn(),
  findManagerPackage: vi.fn(),
  findOwnedPackageAssets: vi.fn(),
  findPackageForAdmin: vi.fn(),
  findPublishedPackageById: vi.fn(),
  findUnreferencedPackageAssets: vi.fn(),
  insertManagerPackage: vi.fn(),
  insertPackageAsset: vi.fn(),
  isPackageImageStorageAvailable: vi.fn(),
  listManagerPackages: vi.fn(),
  listPublishedPackages: vi.fn(),
  recordAdminAudit: vi.fn(),
  removePackageAsset: vi.fn(),
  updateAdminPackageStatus: vi.fn(),
  updateManagerPackage: vi.fn(),
  updateManagerPackageStatus: vi.fn(),
  uploadPackageImage: vi.fn(),
}));

vi.mock("../src/modules/packages/packages.repository.js", () => ({
  archiveManagerPackage: mocks.archiveManagerPackage,
  findActivePackageCategory: mocks.findActivePackageCategory,
  findManagerPackage: mocks.findManagerPackage,
  findOwnedPackageAssets: mocks.findOwnedPackageAssets,
  findPackageForAdmin: mocks.findPackageForAdmin,
  findPublishedPackageById: mocks.findPublishedPackageById,
  findUnreferencedPackageAssets: mocks.findUnreferencedPackageAssets,
  insertManagerPackage: mocks.insertManagerPackage,
  insertPackageAsset: mocks.insertPackageAsset,
  listManagerPackages: mocks.listManagerPackages,
  listPublishedPackages: mocks.listPublishedPackages,
  removePackageAsset: mocks.removePackageAsset,
  updateAdminPackageStatus: mocks.updateAdminPackageStatus,
  updateManagerPackage: mocks.updateManagerPackage,
  updateManagerPackageStatus: mocks.updateManagerPackageStatus,
}));

vi.mock("../src/modules/admin/audit.repository.js", () => ({
  recordAdminAudit: mocks.recordAdminAudit,
}));
vi.mock("../src/services/notifications.js", () => ({
  createNotificationEvent: mocks.createNotificationEvent,
}));

vi.mock("../src/services/image-storage.js", () => ({
  deletePackageImage: mocks.deletePackageImage,
  getImageUploadMaxBytes: () => 5 * 1024 * 1024,
  isPackageImageStorageAvailable: mocks.isPackageImageStorageAvailable,
  uploadPackageImage: mocks.uploadPackageImage,
}));

const {
  createManagerPackage,
  editManagerPackage,
  getManagerPackage,
  moderatePackageStatus,
  uploadManagerPackageImage,
} = await import("../src/modules/packages/packages.service.js");

const validDraft = {
  name: "Garden Feast",
  description: "Seasonal dishes for private events.",
  categoryId: "66f000000000000000000001",
  pricePerPerson: "1250.00",
  minGuestCount: 20,
  images: [],
  menuItems: [],
  additionalInformation: "",
  publicationStatus: "draft",
};

describe("manager package service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
  });

  it("creates an empty-menu package as a draft", async () => {
    mocks.findActivePackageCategory.mockResolvedValue({
      _id: "66f000000000000000000001",
    });
    mocks.findOwnedPackageAssets.mockResolvedValue([]);
    mocks.insertManagerPackage.mockResolvedValue({ id: "package-id" });

    await expect(
      createManagerPackage("66f000000000000000000002", validDraft),
    ).resolves.toEqual({ id: "package-id" });
    expect(mocks.insertManagerPackage).toHaveBeenCalledWith(
      "66f000000000000000000002",
      expect.objectContaining({ publicationStatus: "draft", menuItems: [] }),
    );
    expect(
      mocks.insertManagerPackage.mock.calls[0][1].categoryId,
    ).toBeInstanceOf(ObjectId);
  });

  it("prevents publishing without package images and menu items", async () => {
    mocks.findActivePackageCategory.mockResolvedValue({
      _id: "66f000000000000000000001",
    });
    mocks.findOwnedPackageAssets.mockResolvedValue([]);

    await expect(
      createManagerPackage("66f000000000000000000002", {
        ...validDraft,
        publicationStatus: "published",
      }),
    ).rejects.toMatchObject({
      code: "PACKAGE_INCOMPLETE",
      statusCode: 400,
    });
    expect(mocks.insertManagerPackage).not.toHaveBeenCalled();
  });

  it("hides another manager's package from read and edit operations", async () => {
    mocks.findManagerPackage.mockResolvedValue(null);

    await expect(
      getManagerPackage("66f000000000000000000002", "66f000000000000000000003"),
    ).rejects.toMatchObject({ code: "PACKAGE_NOT_FOUND", statusCode: 404 });
    await expect(
      editManagerPackage(
        "66f000000000000000000002",
        "66f000000000000000000003",
        validDraft,
      ),
    ).rejects.toMatchObject({ code: "PACKAGE_NOT_FOUND", statusCode: 404 });
    expect(mocks.updateManagerPackage).not.toHaveBeenCalled();
  });

  it("rejects image content that does not match an allowed image signature", async () => {
    mocks.isPackageImageStorageAvailable.mockReturnValue(true);

    await expect(
      uploadManagerPackageImage("66f000000000000000000002", {
        buffer: Buffer.from("not an image"),
        mimetype: "image/png",
        size: 12,
      }),
    ).rejects.toMatchObject({
      code: "UNSUPPORTED_IMAGE_TYPE",
      statusCode: 415,
    });
    expect(mocks.uploadPackageImage).not.toHaveBeenCalled();
    expect(mocks.insertPackageAsset).not.toHaveBeenCalled();
  });

  it("does not record an asset when ImgBB upload fails", async () => {
    mocks.isPackageImageStorageAvailable.mockReturnValue(true);
    mocks.uploadPackageImage.mockRejectedValue(
      new AppError(502, "IMAGE_UPLOAD_FAILED", "Upload failed."),
    );
    const onePixelPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0y8AAAAASUVORK5CYII=",
      "base64",
    );

    await expect(
      uploadManagerPackageImage("66f000000000000000000002", {
        buffer: onePixelPng,
        mimetype: "image/png",
        size: onePixelPng.length,
      }),
    ).rejects.toMatchObject({ code: "IMAGE_UPLOAD_FAILED" });
    expect(mocks.insertPackageAsset).not.toHaveBeenCalled();
  });

  it("notifies the owning manager when an admin moderates a package status", async () => {
    const packageId = "66f000000000000000000003";
    const managerId = "66f000000000000000000002";
    mocks.findPackageForAdmin.mockResolvedValue({
      id: packageId,
      name: "Garden Feast",
      publicationStatus: "published",
      manager: { id: managerId },
    });
    mocks.updateAdminPackageStatus.mockResolvedValue({
      id: packageId,
      name: "Garden Feast",
      publicationStatus: "archived",
      updatedAt: "2026-12-19T10:00:00.000Z",
      manager: { id: managerId },
    });

    const updated = await moderatePackageStatus(
      packageId,
      "archived",
      "admin-one",
    );

    expect(updated.publicationStatus).toBe("archived");
    expect(mocks.recordAdminAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "admin-one",
        action: "PACKAGE_MODERATION_CHANGED",
        resourceType: "package",
        resourceId: packageId,
      }),
    );
    expect(mocks.createNotificationEvent).toHaveBeenCalledWith({
      userId: managerId,
      type: "PACKAGE_MODERATION",
      title: "Package status updated",
      message: expect.stringContaining("archived"),
      relatedResource: { type: "package", id: packageId },
      dedupeKey: `PACKAGE_MODERATION:${packageId}:archived:2026-12-19T10:00:00.000Z`,
    });
  });

  it("still returns the moderation result if its notification cannot be persisted", async () => {
    mocks.findPackageForAdmin.mockResolvedValue({
      id: "66f000000000000000000003",
      name: "Garden Feast",
      publicationStatus: "published",
      manager: { id: "66f000000000000000000002" },
    });
    mocks.updateAdminPackageStatus.mockResolvedValue({
      id: "66f000000000000000000003",
      publicationStatus: "draft",
      updatedAt: "2026-12-19T10:00:00.000Z",
    });
    mocks.createNotificationEvent.mockRejectedValue(new Error("DB unavailable"));

    await expect(
      moderatePackageStatus(
        "66f000000000000000000003",
        "draft",
        "admin-one",
      ),
    ).resolves.toMatchObject({ publicationStatus: "draft" });
    expect(mocks.createNotificationEvent).toHaveBeenCalledOnce();
  });

  it("records the authenticated owner and ImgBB metadata after upload", async () => {
    mocks.isPackageImageStorageAvailable.mockReturnValue(true);
    mocks.uploadPackageImage.mockResolvedValue({
      publicId:
        "imgbb/packages/66f000000000000000000002/8d4edb36-5d6e-4e16-a3df-2ca68f193856",
      url: "https://i.ibb.co/example/example.png",
      width: 1,
      height: 1,
      format: "png",
    });
    const onePixelPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0y8AAAAASUVORK5CYII=",
      "base64",
    );

    await expect(
      uploadManagerPackageImage("66f000000000000000000002", {
        buffer: onePixelPng,
        mimetype: "image/png",
        size: onePixelPng.length,
      }),
    ).resolves.toMatchObject({
      publicId:
        "imgbb/packages/66f000000000000000000002/8d4edb36-5d6e-4e16-a3df-2ca68f193856",
      width: 1,
      format: "png",
    });
    expect(mocks.insertPackageAsset).toHaveBeenCalledWith(
      expect.objectContaining({
        managerId: "66f000000000000000000002",
        width: 1,
        height: 1,
      }),
    );
  });
});
