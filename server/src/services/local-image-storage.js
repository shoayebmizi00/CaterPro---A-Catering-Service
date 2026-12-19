import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

const LOCAL_IMAGE_PUBLIC_ID =
  /^local\/(?:profiles\/[a-f\d-]{36}|(?:packages|business-profiles)\/[a-f\d]{24}\/[a-f\d-]{36})\.(?:jpg|png|webp)$/i;
const allowedFolders = new Set([
  "packages",
  "profiles",
  "business-profiles",
]);
const allowedExtensions = new Set(["jpg", "png", "webp"]);

export const localPackageImageDirectory = fileURLToPath(
  new URL("../../uploads", import.meta.url),
);

function localImagePath(directory, publicId) {
  if (!LOCAL_IMAGE_PUBLIC_ID.test(publicId)) {
    throw new AppError(400, "INVALID_IMAGE", "The image reference is invalid.");
  }

  const imagePath = resolve(
    directory,
    ...publicId.slice("local/".length).split("/"),
  );
  const root = resolve(directory);
  if (!imagePath.startsWith(`${root}${sep}`)) {
    throw new AppError(400, "INVALID_IMAGE", "The image reference is invalid.");
  }

  return imagePath;
}

export function isLocalImagePublicId(publicId) {
  return typeof publicId === "string" && LOCAL_IMAGE_PUBLIC_ID.test(publicId);
}

export function createLocalImageStorage({ directory, baseUrl }) {
  return {
    async upload(buffer, { folder, managerId, extension, width, height }) {
      if (!allowedFolders.has(folder) || !allowedExtensions.has(extension)) {
        throw new AppError(
          400,
          "INVALID_IMAGE",
          "The image metadata is invalid.",
        );
      }

      const ownerPath =
        folder === "profiles"
          ? ""
          : `${managerId}/`;
      if (folder !== "profiles" && !/^[a-f\d]{24}$/i.test(managerId ?? "")) {
        throw new AppError(400, "INVALID_IMAGE", "The image owner is invalid.");
      }

      const publicId = `local/${folder}/${ownerPath}${randomUUID()}.${extension}`;
      const path = localImagePath(directory, publicId);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, buffer, { flag: "wx", mode: 0o640 });

      const url = new URL(
        `/uploads/${publicId.slice("local/".length)}`,
        baseUrl,
      ).toString();
      return {
        publicId,
        url,
        width,
        height,
        format: extension === "jpg" ? "jpeg" : extension,
      };
    },

    async delete(publicId) {
      const path = localImagePath(directory, publicId);
      try {
        await unlink(path);
      } catch (error) {
        if (error?.code !== "ENOENT") throw error;
      }
    },
  };
}

const localImageStorage = createLocalImageStorage({
  directory: localPackageImageDirectory,
  baseUrl: env.BETTER_AUTH_URL,
});

export function uploadLocalImage(buffer, metadata) {
  if (env.NODE_ENV === "production") {
    throw new AppError(
      503,
      "IMAGE_STORAGE_UNAVAILABLE",
      "Local image storage is only available outside production.",
    );
  }
  return localImageStorage.upload(buffer, metadata);
}

export function deleteLocalImage(publicId) {
  return localImageStorage.delete(publicId);
}
