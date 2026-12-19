import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import { logger } from "../config/logger.js";
import {
  deleteLocalImage,
  isLocalImagePublicId,
  uploadLocalImage,
} from "./local-image-storage.js";

const isConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME &&
  env.CLOUDINARY_API_KEY &&
  env.CLOUDINARY_API_SECRET,
);

if (isConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function requireCloudinary() {
  if (!isConfigured) {
    throw new AppError(
      503,
      "IMAGE_STORAGE_UNAVAILABLE",
      "Image storage is not configured.",
    );
  }
}

export async function uploadPackageImage(buffer, managerId, metadata) {
  if (!isConfigured) {
    if (env.NODE_ENV === "production") requireCloudinary();
    return uploadLocalImage(buffer, {
      ...metadata,
      folder: "packages",
      managerId,
    });
  }
  const publicId = `caterpro/packages/${managerId}/${randomUUID()}`;

  try {
    const result = await new Promise((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          overwrite: false,
          resource_type: "image",
          unique_filename: false,
        },
        (error, uploaded) => {
          if (error) reject(error);
          else resolve(uploaded);
        },
      );
      upload.end(buffer);
    });

    return {
      publicId: result.public_id,
      url: result.secure_url,
      width: result.width,
      height: result.height,
      format: result.format,
    };
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        managerId,
      },
      "Cloudinary package image upload failed",
    );
    throw new AppError(
      502,
      "IMAGE_UPLOAD_FAILED",
      "The image could not be uploaded. Please try again.",
    );
  }
}

export async function deletePackageImage(publicId) {
  if (isLocalImagePublicId(publicId)) {
    await deleteLocalImage(publicId);
    return;
  }
  requireCloudinary();
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error("Cloudinary did not confirm image deletion.");
    }
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Cloudinary package image cleanup failed",
    );
    throw new AppError(
      502,
      "IMAGE_DELETE_FAILED",
      "The unused image could not be removed from storage.",
    );
  }
}

export async function uploadProfileImage(buffer, metadata) {
  if (!isConfigured) {
    if (env.NODE_ENV === "production") requireCloudinary();
    return uploadLocalImage(buffer, { ...metadata, folder: "profiles" });
  }
  const publicId = `caterpro/profiles/${randomUUID()}`;
  try {
    const result = await new Promise((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          overwrite: false,
          resource_type: "image",
          unique_filename: false,
        },
        (error, uploaded) => {
          if (error) reject(error);
          else resolve(uploaded);
        },
      );
      upload.end(buffer);
    });
    return { publicId: result.public_id, url: result.secure_url };
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Cloudinary profile image upload failed",
    );
    throw new AppError(
      502,
      "IMAGE_UPLOAD_FAILED",
      "The profile image could not be uploaded. Please try again.",
    );
  }
}

export async function deleteProfileImage(publicId) {
  if (isLocalImagePublicId(publicId)) {
    await deleteLocalImage(publicId);
    return;
  }
  requireCloudinary();
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error("Cloudinary did not confirm image deletion.");
    }
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Cloudinary profile image cleanup failed",
    );
    throw new AppError(
      502,
      "IMAGE_DELETE_FAILED",
      "The unused profile image could not be removed from storage.",
    );
  }
}

export async function uploadBusinessProfileImage(buffer, managerId, metadata) {
  const safeManagerId =
    managerId.replace(/[^a-zA-Z0-9_-]/g, "").slice(-64) || "manager";
  if (!isConfigured) {
    if (env.NODE_ENV === "production") requireCloudinary();
    return uploadLocalImage(buffer, {
      ...metadata,
      folder: "business-profiles",
      managerId: safeManagerId,
    });
  }
  requireCloudinary();
  const publicId = `caterpro/business-profiles/${safeManagerId}/${randomUUID()}`;
  try {
    const result = await new Promise((resolve, reject) => {
      const upload = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          overwrite: false,
          resource_type: "image",
          unique_filename: false,
        },
        (error, uploaded) => {
          if (error) reject(error);
          else resolve(uploaded);
        },
      );
      upload.end(buffer);
    });
    return { publicId: result.public_id, url: result.secure_url };
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        managerId,
      },
      "Cloudinary business image upload failed",
    );
    throw new AppError(
      502,
      "IMAGE_UPLOAD_FAILED",
      "The business image could not be uploaded. Please try again.",
    );
  }
}

export async function deleteBusinessProfileImage(publicId) {
  if (isLocalImagePublicId(publicId)) {
    await deleteLocalImage(publicId);
    return;
  }
  requireCloudinary();
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error("Cloudinary did not confirm image deletion.");
    }
  } catch (error) {
    logger.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Cloudinary business image cleanup failed",
    );
    throw new AppError(
      502,
      "IMAGE_DELETE_FAILED",
      "The unused business image could not be removed from storage.",
    );
  }
}

export function isCloudinaryConfigured() {
  return isConfigured;
}

export function isPackageImageStorageAvailable() {
  return isConfigured || env.NODE_ENV !== "production";
}
