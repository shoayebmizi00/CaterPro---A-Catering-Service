import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/app-error.js";
import { parseCloudinaryUrl } from "../utils/cloudinary-url.js";
import {
  deleteLocalImage,
  isLocalImagePublicId,
  uploadLocalImage,
} from "./local-image-storage.js";

const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";
const IMGBB_IMAGE_HOSTS = new Set(["i.ibb.co", "i.ibb.co.com"]);
const CLOUDINARY_IMAGE_HOST = "res.cloudinary.com";
const DEFAULT_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

const explicitCloudinaryConfig =
  env.CLOUDINARY_CLOUD_NAME &&
  env.CLOUDINARY_API_KEY &&
  env.CLOUDINARY_API_SECRET
    ? {
        cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY,
        api_secret: env.CLOUDINARY_API_SECRET,
      }
    : null;
const cloudinaryUrlConfig = explicitCloudinaryConfig
  ? null
  : parseCloudinaryUrl(env.CLOUDINARY_URL);
const cloudinaryConfig =
  explicitCloudinaryConfig ??
  (cloudinaryUrlConfig
    ? {
        cloud_name: cloudinaryUrlConfig.cloudName,
        api_key: cloudinaryUrlConfig.apiKey,
        api_secret: cloudinaryUrlConfig.apiSecret,
      }
    : null);
const isCloudinaryConfigured = Boolean(cloudinaryConfig);
const isImgBbConfigured = Boolean(env.IMGBB_API_KEY);

if (cloudinaryConfig) {
  cloudinary.config({
    ...cloudinaryConfig,
    secure: true,
  });
}

// Cloudinary stays the preferred provider whenever it is fully configured.
// ImgBB remains available as a fallback when only IMGBB_API_KEY is supplied.
const provider = isCloudinaryConfigured
  ? "cloudinary"
  : isImgBbConfigured
    ? "imgbb"
    : null;
const providerLabel = provider === "cloudinary" ? "Cloudinary" : "ImgBB";

function requireImageStorage() {
  if (!provider) {
    throw new AppError(
      503,
      "IMAGE_STORAGE_UNAVAILABLE",
      "Image storage is not configured.",
    );
  }
}

function requireCloudinary() {
  if (!isCloudinaryConfigured) {
    throw new AppError(
      503,
      "IMAGE_STORAGE_UNAVAILABLE",
      "Image storage is not configured.",
    );
  }
}

function createPublicId(folder, managerId) {
  const namespace = provider === "cloudinary" ? "caterpro" : "imgbb";
  if (folder === "profiles") {
    return `${namespace}/profiles/${randomUUID()}`;
  }
  if (!/^[a-f\d]{24}$/i.test(managerId ?? "")) {
    throw new AppError(400, "INVALID_IMAGE", "The image owner is invalid.");
  }
  return `${namespace}/${folder}/${managerId}/${randomUUID()}`;
}

function parseCloudinaryImageUrl(value) {
  if (typeof value !== "string") {
    throw new Error("Cloudinary did not return an image URL.");
  }
  const parsed = new URL(value);
  if (
    parsed.protocol !== "https:" ||
    parsed.hostname.toLowerCase() !== CLOUDINARY_IMAGE_HOST
  ) {
    throw new Error("Cloudinary returned an unsupported image URL.");
  }
  return parsed.toString();
}

function parseImgBbImageUrl(value) {
  if (typeof value !== "string") {
    throw new Error("ImgBB did not return an image URL.");
  }
  const parsed = new URL(value);
  if (
    parsed.protocol !== "https:" ||
    !IMGBB_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())
  ) {
    throw new Error("ImgBB returned an unsupported image URL.");
  }
  return parsed.toString();
}

async function uploadToCloudinary(
  buffer,
  { publicId, folder, managerId, failureMessage, logLabel },
) {
  requireCloudinary();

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
          else if (!uploaded) {
            reject(new Error("Cloudinary returned an empty upload result."));
          } else resolve(uploaded);
        },
      );
      upload.end(buffer);
    });

    return {
      url: parseCloudinaryImageUrl(result.secure_url),
      width: result.width,
      height: result.height,
      format: result.format,
    };
  } catch (error) {
    logger.error(
      {
        provider,
        errorName: error instanceof Error ? error.name : "UnknownError",
        folder,
        managerId,
      },
      `${providerLabel} ${logLabel}`,
    );
    throw new AppError(502, "IMAGE_UPLOAD_FAILED", failureMessage);
  }
}

async function uploadToImgBb(
  buffer,
  { name, folder, managerId, failureMessage, logLabel },
) {
  requireImageStorage();

  try {
    const uploadUrl = new URL(IMGBB_UPLOAD_URL);
    uploadUrl.searchParams.set("key", env.IMGBB_API_KEY);

    const form = new FormData();
    form.append("image", buffer.toString("base64"));
    form.append("name", name);

    const response = await fetch(uploadUrl, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(env.IMGBB_TIMEOUT_MS),
    });

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error("ImgBB returned an invalid response.");
    }

    if (!response.ok || payload?.success !== true || !payload?.data) {
      throw new Error("ImgBB rejected the image upload.");
    }

    return {
      url: parseImgBbImageUrl(payload.data.url ?? payload.data.display_url),
    };
  } catch (error) {
    logger.error(
      {
        provider,
        errorName: error instanceof Error ? error.name : "UnknownError",
        folder,
        managerId,
      },
      `${providerLabel} ${logLabel}`,
    );
    throw new AppError(502, "IMAGE_UPLOAD_FAILED", failureMessage);
  }
}

async function uploadImage(
  buffer,
  { folder, managerId, extension, width, height },
  { failureMessage, logLabel },
) {
  if (!provider) {
    if (env.NODE_ENV === "production") requireImageStorage();
    return uploadLocalImage(buffer, {
      folder,
      managerId,
      extension,
      width,
      height,
    });
  }

  const publicId = createPublicId(folder, managerId);

  if (provider === "cloudinary") {
    const uploaded = await uploadToCloudinary(buffer, {
      publicId,
      folder,
      managerId,
      failureMessage,
      logLabel,
    });
    return {
      publicId,
      url: uploaded.url,
      width: uploaded.width,
      height: uploaded.height,
      format: uploaded.format,
    };
  }

  const fileExtension = extension === "jpeg" ? "jpg" : extension;
  const uploaded = await uploadToImgBb(buffer, {
    name: `${publicId.split("/").pop()}.${fileExtension}`,
    folder,
    managerId,
    failureMessage,
    logLabel,
  });

  return {
    publicId,
    url: uploaded.url,
    width,
    height,
    format: extension === "jpg" ? "jpeg" : extension,
  };
}

async function deleteCloudinaryImage(
  publicId,
  { failureMessage, logLabel },
) {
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
        provider: "cloudinary",
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      `Cloudinary ${logLabel}`,
    );
    throw new AppError(502, "IMAGE_DELETE_FAILED", failureMessage);
  }
}

async function deleteImage(publicId, { failureMessage, logLabel }) {
  if (isLocalImagePublicId(publicId)) {
    await deleteLocalImage(publicId);
    return;
  }
  if (typeof publicId !== "string") return;

  if (publicId.startsWith("caterpro/")) {
    await deleteCloudinaryImage(publicId, { failureMessage, logLabel });
    return;
  }

  // ImgBB has no programmatic delete API. Callers still remove the database
  // reference; the remote image can be removed via its delete_url.
}

export async function uploadPackageImage(buffer, managerId, metadata) {
  return uploadImage(
    buffer,
    { ...metadata, folder: "packages", managerId },
    {
      failureMessage: "The image could not be uploaded. Please try again.",
      logLabel: "package image upload failed",
    },
  );
}

export async function deletePackageImage(publicId) {
  await deleteImage(publicId, {
    failureMessage: "The unused image could not be removed from storage.",
    logLabel: "package image cleanup failed",
  });
}

export async function uploadProfileImage(buffer, metadata) {
  const image = await uploadImage(
    buffer,
    { ...metadata, folder: "profiles" },
    {
      failureMessage:
        "The profile image could not be uploaded. Please try again.",
      logLabel: "profile image upload failed",
    },
  );
  return { publicId: image.publicId, url: image.url };
}

export async function deleteProfileImage(publicId) {
  await deleteImage(publicId, {
    failureMessage:
      "The unused profile image could not be removed from storage.",
    logLabel: "profile image cleanup failed",
  });
}

export async function uploadBusinessProfileImage(
  buffer,
  managerId,
  metadata,
) {
  const image = await uploadImage(
    buffer,
    { ...metadata, folder: "business-profiles", managerId },
    {
      failureMessage:
        "The business image could not be uploaded. Please try again.",
      logLabel: "business image upload failed",
    },
  );
  return { publicId: image.publicId, url: image.url };
}

export async function deleteBusinessProfileImage(publicId) {
  await deleteImage(publicId, {
    failureMessage:
      "The unused business image could not be removed from storage.",
    logLabel: "business image cleanup failed",
  });
}

export function getConfiguredImageStorageProvider() {
  return provider;
}

export function getImageUploadMaxBytes() {
  if (provider === "cloudinary") {
    return env.CLOUDINARY_UPLOAD_MAX_BYTES ?? DEFAULT_UPLOAD_MAX_BYTES;
  }
  return env.IMGBB_UPLOAD_MAX_BYTES ?? DEFAULT_UPLOAD_MAX_BYTES;
}

export function isImageStorageConfigured() {
  return Boolean(provider);
}

export function isPackageImageStorageAvailable() {
  return Boolean(provider) || env.NODE_ENV !== "production";
}

export function getImageStorageHealth() {
  if (provider) {
    return { status: "configured", provider };
  }
  if (env.NODE_ENV !== "production") {
    return { status: "configured", provider: "local" };
  }
  return { status: "not_configured", provider: null };
}
