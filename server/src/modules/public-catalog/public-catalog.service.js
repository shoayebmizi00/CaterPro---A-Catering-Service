import { AppError } from "../../utils/app-error.js";
import {
  findPublishedPackageById,
  listActiveCategories,
  listPublishedPackages,
} from "./public-catalog.repository.js";

export async function getPublicCategories(query) {
  return listActiveCategories(query);
}

export async function searchPublicPackages(query) {
  return listPublishedPackages(query);
}

export async function getPublicPackage(packageId) {
  const packageDocument = await findPublishedPackageById(packageId);
  if (!packageDocument) {
    throw new AppError(404, "PACKAGE_NOT_FOUND", "The package was not found.");
  }

  return packageDocument;
}
