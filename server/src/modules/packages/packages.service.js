import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { Decimal128 } from "mongodb";
import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { createNotificationEvent } from "../../services/notifications.js";
import { recordAdminAudit } from "../admin/audit.repository.js";
import { toObjectId } from "../../utils/object-id.js";
import { getSafeImageDimensions } from "../../services/image-metadata.js";
import {
  deletePackageImage,
  getImageUploadMaxBytes,
  isPackageImageStorageAvailable,
  uploadPackageImage,
} from "../../services/image-storage.js";
import {
  archiveManagerPackage,
  findActivePackageCategory,
  findAdminPackageRecord,
  findPackageForAdmin,
  findManagerPackage,
  findOwnedPackageAssets,
  findPublishedPackageById,
  findUnreferencedPackageAssets,
  insertManagerPackage,
  insertPackageAsset,
  listAdminPackages,
  listManagerPackages,
  removePackageAsset,
  updateAdminPackage,
  updateManagerPackage,
  updateManagerPackageStatus,
  updateAdminPackageStatus,
  listPublishedPackages,
} from "./packages.repository.js";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MANAGER_ASSET_ID =
  /^(?:imgbb|caterpro|local)\/packages\/([a-f\d]{24})\/[a-f\d-]{36}(?:\.(?:jpg|png|webp))?$/i;

function assertOwnedAssetId(managerId, publicId) {
  const match = MANAGER_ASSET_ID.exec(publicId);
  if (!match || match[1].toLowerCase() !== managerId.toLowerCase()) {
    throw new AppError(
      400,
      "INVALID_IMAGE",
      "One or more images do not belong to your account.",
    );
  }
}

function packageAssetReferences(input) {
  return [
    ...input.images.map(({ publicId }) => publicId),
    ...input.menuItems
      .map(({ imagePublicId, image }) => imagePublicId ?? image?.publicId)
      .filter(Boolean),
  ];
}

async function resolvePackageInput(managerId, input) {
  const publicIds = [...new Set(packageAssetReferences(input))];
  publicIds.forEach((publicId) => assertOwnedAssetId(managerId, publicId));
  const assets = await findOwnedPackageAssets(managerId, publicIds);
  if (assets.length !== publicIds.length) {
    throw new AppError(
      400,
      "IMAGE_NOT_FOUND",
      "One or more images are no longer available.",
    );
  }
  const assetsById = new Map(assets.map((asset) => [asset.publicId, asset]));
  const slugBase = input.name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);

  return {
    name: input.name,
    slug: `${slugBase || "package"}-${randomUUID().slice(0, 8)}`,
    description: input.description,
    categoryId: toObjectId(input.categoryId, "categoryId"),
    pricePerPerson: Decimal128.fromString(input.pricePerPerson),
    minGuestCount: input.minGuestCount,
    images: input.images.map(({ publicId, sortOrder }) => {
      const asset = assetsById.get(publicId);
      return {
        publicId: asset.publicId,
        url: asset.url,
        width: asset.width,
        height: asset.height,
        sortOrder,
      };
    }),
    menuItems: input.menuItems.map((item) => ({
      name: item.name,
      description: item.description,
      category: item.category,
      image: item.imagePublicId
        ? (() => {
            const asset = assetsById.get(item.imagePublicId);
            return {
              publicId: asset.publicId,
              url: asset.url,
              width: asset.width,
              height: asset.height,
            };
          })()
        : null,
      sortOrder: item.sortOrder,
    })),
    additionalInformation: input.additionalInformation,
    publicationStatus: input.publicationStatus,
  };
}

function assertPublishable(packageData, category) {
  if (
    !category ||
    packageData.name.length < 2 ||
    packageData.description.length < 10 ||
    !packageData.pricePerPerson ||
    Number(packageData.pricePerPerson.toString()) <= 0 ||
    packageData.minGuestCount < 1 ||
    packageData.images.length === 0 ||
    packageData.menuItems.length === 0
  ) {
    throw new AppError(
      400,
      "PACKAGE_INCOMPLETE",
      "Add a category, valid details, at least one package image, and one menu item before publishing.",
    );
  }
}

async function cleanupUnusedAssets(managerId, publicIds) {
  const candidates = await findUnreferencedPackageAssets(managerId, publicIds);
  for (const asset of candidates) {
    await deletePackageImage(asset.publicId);
    await removePackageAsset(managerId, asset.publicId);
  }
  return candidates.length;
}

export async function uploadManagerPackageImage(managerId, file) {
  if (!isPackageImageStorageAvailable()) {
    throw new AppError(
      503,
      "IMAGE_STORAGE_UNAVAILABLE",
      "Image storage is not configured.",
    );
  }
  if (!file?.buffer || file.size > getImageUploadMaxBytes()) {
    throw new AppError(
      413,
      "IMAGE_TOO_LARGE",
      "Images must be within the configured upload size limit.",
    );
  }
  if (!IMAGE_TYPES.has(file.mimetype)) {
    throw new AppError(
      415,
      "UNSUPPORTED_IMAGE_TYPE",
      "Upload a JPEG, PNG, or WebP image.",
    );
  }

  const detectedType = await fileTypeFromBuffer(file.buffer);
  if (!detectedType || !IMAGE_TYPES.has(detectedType.mime)) {
    throw new AppError(
      415,
      "UNSUPPORTED_IMAGE_TYPE",
      "The uploaded file is not a supported image.",
    );
  }
  if (detectedType.mime !== file.mimetype) {
    throw new AppError(
      415,
      "IMAGE_TYPE_MISMATCH",
      "The image content does not match its declared file type.",
    );
  }

  const image = await uploadPackageImage(file.buffer, managerId, {
    extension: detectedType.ext,
    ...getSafeImageDimensions(file.buffer),
  });
  const asset = {
    ...image,
    managerId,
    createdAt: new Date(),
  };
  try {
    await insertPackageAsset(asset);
  } catch (error) {
    try {
      await deletePackageImage(image.publicId);
    } catch {
      throw new AppError(
        502,
        "IMAGE_UPLOAD_ROLLBACK_FAILED",
        "The image upload could not be recorded or safely rolled back.",
      );
    }
    throw error;
  }

  return {
    publicId: image.publicId,
    url: image.url,
    width: image.width,
    height: image.height,
    format: image.format,
  };
}

export async function searchPublicPackages(query) {
  return listPublishedPackages(query);
}

export async function searchFeaturedPackages(query) {
  return listPublishedPackages(query, { featuredOnly: true });
}

export async function getPublicPackage(packageId) {
  const packageDocument = await findPublishedPackageById(packageId);
  if (!packageDocument) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  return packageDocument;
}

export async function createManagerPackage(managerId, input) {
  const category = await findActivePackageCategory(input.categoryId);
  if (!category) {
    throw new AppError(
      400,
      "INVALID_CATEGORY",
      "Select an active package category.",
    );
  }
  const packageData = await resolvePackageInput(managerId, input);
  if (input.publicationStatus === "published") {
    assertPublishable(packageData, category);
  }
  return insertManagerPackage(managerId, packageData);
}

export async function searchManagerPackages(managerId, query) {
  return listManagerPackages(managerId, query);
}

export async function searchAdminPackages(query) {
  return listAdminPackages(query);
}

export async function getAdminPackage(packageId) {
  const packageDocument = await findPackageForAdmin(packageId);
  if (!packageDocument) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  return packageDocument;
}

export async function moderatePackageStatus(packageId, status, actorId) {
  const packageDocument = await findPackageForAdmin(packageId);
  if (!packageDocument) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  if (status === "published") {
    if (!packageDocument.category?.id) {
      throw new AppError(
        400,
        "INVALID_CATEGORY",
        "The package must have an active category before publishing.",
      );
    }
    const category = await findActivePackageCategory(
      packageDocument.category.id,
    );
    assertPublishable(packageDocument, category);
  }
  const updated = await updateAdminPackageStatus(packageId, status);
  if (!updated) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  await recordAdminAudit({
    actorId,
    action: "PACKAGE_MODERATION_CHANGED",
    resourceType: "package",
    resourceId: packageId,
    details: {
      previousStatus: packageDocument.publicationStatus,
      status,
    },
  });

  const managerId = packageDocument.manager?.id;
  if (managerId) {
    try {
      await createNotificationEvent({
        userId: String(managerId),
        type: "PACKAGE_MODERATION",
        title: "Package status updated",
        message: `An administrator changed your ${packageDocument.name} package status to ${status}.`,
        relatedResource: { type: "package", id: String(updated.id ?? packageId) },
        dedupeKey: `PACKAGE_MODERATION:${packageId}:${status}:${updated.updatedAt ?? Date.now()}`,
      });
    } catch (error) {
      logger.warn(
        { error, packageId },
        "Package moderation notification could not be persisted",
      );
    }
  }
  return updated;
}

async function requireAdminPackageRecord(packageId) {
  const packageDocument = await findAdminPackageRecord(packageId);
  if (!packageDocument) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  return packageDocument;
}

export async function editAdminPackage(packageId, input, actorId) {
  const current = await requireAdminPackageRecord(packageId);
  const category = await findActivePackageCategory(input.categoryId);
  if (!category) {
    throw new AppError(
      400,
      "INVALID_CATEGORY",
      "Select an active package category.",
    );
  }
  const packageData = await resolvePackageInput(current.managerId, input);
  packageData.publicationStatus = current.publicationStatus;
  if (typeof input.isFeatured === "boolean") {
    packageData.isFeatured = input.isFeatured;
  }
  if (packageData.publicationStatus === "published") {
    assertPublishable(packageData, category);
  }
  const updated = await updateAdminPackage(packageId, packageData);
  if (!updated) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }

  try {
    await cleanupUnusedAssets(
      current.managerId,
      packageAssetReferences(current).filter(
        (publicId) => !packageAssetReferences(input).includes(publicId),
      ),
    );
  } catch {
    throw new AppError(
      502,
      "PACKAGE_SAVED_IMAGE_CLEANUP_FAILED",
      "The package was updated, but removed images could not be cleaned up.",
    );
  }

  await recordAdminAudit({
    actorId,
    action: "PACKAGE_UPDATED",
    resourceType: "package",
    resourceId: packageId,
    details: {
      name: updated.name,
      pricePerPerson: String(updated.pricePerPerson),
      categoryId: input.categoryId,
      publicationStatus: updated.publicationStatus,
      isFeatured:
        typeof input.isFeatured === "boolean"
          ? input.isFeatured
          : current.isFeatured === true,
    },
  });

  const managerId = current.managerId ? String(current.managerId) : null;
  if (managerId) {
    try {
      await createNotificationEvent({
        userId: managerId,
        type: "PACKAGE_UPDATED",
        title: "Package details updated",
        message: `An administrator updated the details for your ${updated.name} package.`,
        relatedResource: { type: "package", id: String(updated.id ?? packageId) },
        dedupeKey: `PACKAGE_UPDATED:${packageId}:${updated.updatedAt ?? Date.now()}`,
      });
    } catch (error) {
      logger.warn(
        { error, packageId },
        "Package update notification could not be persisted",
      );
    }
  }
  return updated;
}

export async function uploadAdminPackageImage(packageId, file) {
  const current = await requireAdminPackageRecord(packageId);
  return uploadManagerPackageImage(current.managerId, file);
}

export async function removeUnusedAdminPackageImages(packageId, publicIds) {
  const current = await requireAdminPackageRecord(packageId);
  return removeUnusedManagerPackageImages(current.managerId, publicIds);
}

export async function getManagerPackage(managerId, packageId) {
  const packageDocument = await findManagerPackage(managerId, packageId);
  if (!packageDocument) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  return packageDocument;
}

export async function editManagerPackage(managerId, packageId, input) {
  const current = await findManagerPackage(managerId, packageId);
  if (!current) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  if (current.publicationStatus === "archived") {
    throw new AppError(
      409,
      "PACKAGE_ARCHIVED",
      "Archived packages cannot be edited.",
    );
  }

  const category = await findActivePackageCategory(input.categoryId);
  if (!category) {
    throw new AppError(
      400,
      "INVALID_CATEGORY",
      "Select an active package category.",
    );
  }
  const packageData = await resolvePackageInput(managerId, input);
  packageData.publicationStatus = current.publicationStatus;
  if (packageData.publicationStatus === "published") {
    assertPublishable(packageData, category);
  }
  const updated = await updateManagerPackage(managerId, packageId, packageData);
  if (!updated) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }

  try {
    await cleanupUnusedAssets(
      managerId,
      packageAssetReferences(current).filter(
        (publicId) => !packageAssetReferences(input).includes(publicId),
      ),
    );
  } catch {
    throw new AppError(
      502,
      "PACKAGE_SAVED_IMAGE_CLEANUP_FAILED",
      "The package was updated, but removed images could not be cleaned up.",
    );
  }
  return updated;
}

export async function changeManagerPackageStatus(managerId, packageId, status) {
  const current = await findManagerPackage(managerId, packageId);
  if (!current) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  if (current.publicationStatus === "archived") {
    throw new AppError(
      409,
      "PACKAGE_ARCHIVED",
      "Archived packages cannot change status.",
    );
  }
  if (status === "archived") {
    return archiveManagerPackage(managerId, packageId);
  }
  if (status === current.publicationStatus) return current;

  if (status === "published") {
    if (!current.category?.id) {
      throw new AppError(
        400,
        "INVALID_CATEGORY",
        "Select an active package category.",
      );
    }
    const category = await findActivePackageCategory(current.category.id);
    assertPublishable(current, category);
  }
  const updated = await updateManagerPackageStatus(
    managerId,
    packageId,
    status,
  );
  if (!updated) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }
  return updated;
}

export async function removeUnusedManagerPackageImages(managerId, publicIds) {
  publicIds.forEach((publicId) => assertOwnedAssetId(managerId, publicId));
  const deleted = await cleanupUnusedAssets(managerId, publicIds);
  return { deleted };
}
