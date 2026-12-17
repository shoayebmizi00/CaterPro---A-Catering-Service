import { ObjectId } from "mongodb";
import { AppError } from "./app-error.js";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export function isObjectId(value) {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value);
}

export function toObjectId(value, field = "id") {
  if (!isObjectId(value)) {
    throw new AppError(
      400,
      "INVALID_OBJECT_ID",
      "A valid resource ID is required.",
      [
        {
          code: "INVALID_OBJECT_ID",
          field,
          message: "Must be a 24-character hexadecimal ObjectId.",
        },
      ],
    );
  }

  return new ObjectId(value);
}
