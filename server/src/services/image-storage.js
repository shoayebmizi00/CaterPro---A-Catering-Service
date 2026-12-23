import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/app-error.js";
import {
  deleteLocalImage,
  isLocalImagePublicId,
  uploadLocalImage,
} from "./local-image-storage.js";

const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";
const IMGBB_IMAGE_HOSTS = new Set(["i.ibb.co", "i.ibb.co.com"]);
const isConfigured = Boolean(env.IMGBB_API_KEY);

function requireImageStorage() {
  if (!isConfigured) {
    throw new AppError(
      503,
      "IMAGE_STORAGE_UNAVAILABLE",
      "Image storage is not configured.",
    );
  }
}

function createPublicId(folder, managerId) {
  if (folder === "profiles") {
    return `imgbb/profiles/${randomUUID()}`;
  }
  if (!/^[a-f\d]{24}$/i.test(managerId ?? "")) {
    throw new AppError(400, "INVALID_IMAGE", "The image owner is invalid.");
  }
  return `imgbb/${folder}/${managerId}/${randomUUID()}`;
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
        errorName: error instanceof Error ? error.name : "UnknownError",
        folder,
        managerId,
      },
      logLabel,
    );
    throw new AppError(502, "IMAGE_UPLOAD_FAILED", failureMessage);
  }
}

async function uploadImage(
  buffer,
  { folder, managerId, extension, width, height },
  { failureMessage, logLabel },
) {
  if (!isConfigured) {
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
  const uploaded = await uploadToImgBb(buffer, {
    name: `${publicId.split("/").pop()}.${extension === "jpeg" ? "jpg" : extension}`,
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

async function deleteImage(publicId) {
  if (isLocalImagePublicId(publicId)) {
    await deleteLocalImage(publicId);
  }
  // ImgBB has no programmatic deletion endpoint. Callers still remove the
  // database reference; the remote image can be removed via its delete_url.
}

export async function uploadPackageImage(buffer, managerId, metadata) {
  return uploadImage(
    buffer,
    { ...metadata, folder: "packages", managerId },
    {
      failureMessage: "The image could not be uploaded. Please try again.",
      logLabel: "ImgBB package image upload failed",
    },
  );
}

export async function deletePackageImage(publicId) {
  await deleteImage(publicId);
}

export async function uploadProfileImage(buffer, metadata) {
  const image = await uploadImage(
    buffer,
    { ...metadata, folder: "profiles" },
    {
      failureMessage:
        "The profile image could not be uploaded. Please try again.",
      logLabel: "ImgBB profile image upload failed",
    },
  );
  return { publicId: image.publicId, url: image.url };
}

export async function deleteProfileImage(publicId) {
  await deleteImage(publicId);
}

export async function uploadBusinessProfileImage(buffer, managerId, metadata) {
  const image = await uploadImage(
    buffer,
    { ...metadata, folder: "business-profiles", managerId },
    {
      failureMessage:
        "The business image could not be uploaded. Please try again.",
      logLabel: "ImgBB business image upload failed",
    },
  );
  return { publicId: image.publicId, url: image.url };
}

export async function deleteBusinessProfileImage(publicId) {
  await deleteImage(publicId);
}

export function isImageStorageConfigured() {
  return isConfigured;
}

export function isPackageImageStorageAvailable() {
  return isConfigured || env.NODE_ENV !== "production";
}
