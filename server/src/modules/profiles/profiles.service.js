import { fileTypeFromBuffer } from "file-type";
import { getSafeImageDimensions } from "../../services/image-metadata.js";
import { AppError } from "../../utils/app-error.js";
import {
  deleteProfileImage,
  uploadProfileImage,
} from "../../services/image-storage.js";
import { findProfile, updateProfile } from "./profiles.repository.js";

const supportedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function getOwnProfile(userId) {
  const profile = await findProfile(userId);
  if (!profile) {
    throw new AppError(404, "USER_NOT_FOUND", "The user profile was not found.");
  }
  return profile;
}

export async function editOwnProfile(userId, input) {
  const profile = await updateProfile(userId, input);
  if (!profile) {
    throw new AppError(404, "USER_NOT_FOUND", "The user profile was not found.");
  }
  return profile;
}

export async function uploadOwnProfileImage(userId, file) {
  const detectedType = await fileTypeFromBuffer(file.buffer);
  if (!detectedType || !supportedImageTypes.has(detectedType.mime)) {
    throw new AppError(
      400,
      "INVALID_IMAGE",
      "Choose a JPEG, PNG, or WebP image.",
    );
  }

  const image = await uploadProfileImage(file.buffer, {
    extension: detectedType.ext,
    ...getSafeImageDimensions(file.buffer),
  });
  const profile = await updateProfile(userId, {
    profileImageUrl: image.url,
  });
  if (!profile) {
    await deleteProfileImage(image.publicId);
    throw new AppError(404, "USER_NOT_FOUND", "The user profile was not found.");
  }
  return profile;
}
