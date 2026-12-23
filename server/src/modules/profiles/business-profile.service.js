import { fileTypeFromBuffer } from "file-type";
import { getSafeImageDimensions } from "../../services/image-metadata.js";
import { AppError } from "../../utils/app-error.js";
import {
  deleteBusinessProfileImage,
  uploadBusinessProfileImage,
} from "../../services/image-storage.js";
import {
  findManagerBusinessProfile,
  saveManagerBusinessProfile,
  updateManagerBusinessImage,
} from "./business-profile.repository.js";

const supportedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function getOwnBusinessProfile(managerId) {
  return findManagerBusinessProfile(managerId);
}

export async function editOwnBusinessProfile(managerId, input) {
  const profile = await saveManagerBusinessProfile(managerId, input);
  if (!profile) {
    throw new AppError(404, "MANAGER_NOT_FOUND", "The manager was not found.");
  }
  return profile;
}

export async function uploadOwnBusinessImage(managerId, file) {
  const detectedType = await fileTypeFromBuffer(file.buffer);
  if (!detectedType || !supportedImageTypes.has(detectedType.mime)) {
    throw new AppError(
      400,
      "INVALID_IMAGE",
      "Choose a JPEG, PNG, or WebP image.",
    );
  }

  const image = await uploadBusinessProfileImage(file.buffer, managerId, {
    extension: detectedType.ext,
    ...getSafeImageDimensions(file.buffer),
  });
  const profile = await updateManagerBusinessImage(managerId, image.url);
  if (!profile) {
    await deleteBusinessProfileImage(image.publicId);
    throw new AppError(404, "MANAGER_NOT_FOUND", "The manager was not found.");
  }
  return profile;
}
