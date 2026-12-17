import multer from "multer";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.CLOUDINARY_UPLOAD_MAX_BYTES,
    files: 1,
  },
});

export function receiveProfileImage(request, response, next) {
  imageUpload.single("file")(request, response, (error) => {
    if (error instanceof multer.MulterError) {
      next(
        new AppError(
          error.code === "LIMIT_FILE_SIZE" ? 413 : 400,
          error.code === "LIMIT_FILE_SIZE" ? "IMAGE_TOO_LARGE" : "INVALID_IMAGE",
          "Upload one JPEG, PNG, or WebP image within the configured size limit.",
        ),
      );
      return;
    }
    if (error) {
      next(error);
      return;
    }
    if (!request.file) {
      next(new AppError(400, "IMAGE_REQUIRED", "Choose an image to upload."));
      return;
    }
    next();
  });
}
