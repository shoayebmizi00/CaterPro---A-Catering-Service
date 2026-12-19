import { imageSize } from "image-size";
import { AppError } from "../utils/app-error.js";

const MAX_IMAGE_DIMENSION = 20_000;
const MAX_IMAGE_PIXELS = 40_000_000;

export function getSafeImageDimensions(buffer) {
  let dimensions;
  try {
    dimensions = imageSize(buffer);
  } catch {
    throw new AppError(
      400,
      "INVALID_IMAGE_DIMENSIONS",
      "The uploaded image dimensions could not be read.",
    );
  }

  if (
    !Number.isSafeInteger(dimensions.width) ||
    !Number.isSafeInteger(dimensions.height) ||
    dimensions.width < 1 ||
    dimensions.height < 1 ||
    dimensions.width > MAX_IMAGE_DIMENSION ||
    dimensions.height > MAX_IMAGE_DIMENSION ||
    dimensions.width * dimensions.height > MAX_IMAGE_PIXELS
  ) {
    throw new AppError(
      413,
      "IMAGE_DIMENSIONS_TOO_LARGE",
      "The image dimensions exceed the supported limit.",
    );
  }

  return { width: dimensions.width, height: dimensions.height };
}
