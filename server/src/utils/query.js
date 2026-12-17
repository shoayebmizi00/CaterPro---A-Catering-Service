import { AppError } from "./app-error.js";

export function parseSort(sort, allowedFields, defaultSort) {
  if (sort === undefined || sort === "") {
    return defaultSort;
  }

  if (typeof sort !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", "Sort must be a string.");
  }

  const [field, direction] = sort.split(":");
  if (
    !Object.hasOwn(allowedFields, field) ||
    !["asc", "desc"].includes(direction)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "The requested sort is not supported.",
    );
  }

  return {
    [allowedFields[field]]: direction === "asc" ? 1 : -1,
  };
}
