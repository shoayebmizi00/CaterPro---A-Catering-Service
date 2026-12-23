import multer from "multer";
import { getImageUploadMaxBytes } from "../../services/image-storage.js";
import { AppError } from "../../utils/app-error.js";

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: getImageUploadMaxBytes(),
    files: 1,
  },
});

export function receivePackageImage(request, response, next) {
  imageUpload.single("file")(request, response, (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        next(
          new AppError(
            413,
            "IMAGE_TOO_LARGE",
            "The image exceeds the configured upload size limit.",
          ),
        );
        return;
      }

      next(
        new AppError(
          400,
          "INVALID_IMAGE_UPLOAD",
          "Upload exactly one image using the file field.",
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
