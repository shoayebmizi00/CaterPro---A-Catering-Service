import { sendSuccess } from "../../utils/api-response.js";
import {
  changeManagerPackageStatus,
  createManagerPackage,
  editAdminPackage,
  editManagerPackage,
  getManagerPackage,
  moderatePackageStatus,
  getAdminPackage,
  getPublicPackage,
  removeUnusedAdminPackageImages,
  removeUnusedManagerPackageImages,
  searchAdminPackages,
  searchManagerPackages,
  searchFeaturedPackages,
  searchPublicPackages,
  uploadAdminPackageImage,
  uploadManagerPackageImage,
} from "./packages.service.js";

export async function listPackages(request, response) {
  const result = await searchPublicPackages(request.validated.query);
  sendSuccess(response, 200, "Packages retrieved.", result.data, result.meta);
}

export async function listFeaturedPackages(request, response) {
  const result = await searchFeaturedPackages(request.validated.query);
  sendSuccess(
    response,
    200,
    "Featured packages retrieved.",
    result.data,
    result.meta,
  );
}

export async function getPackage(request, response) {
  const packageDocument = await getPublicPackage(
    request.validated.params.packageId,
  );
  sendSuccess(response, 200, "Package retrieved.", packageDocument);
}

export async function listManagerPackagesController(request, response) {
  const result = await searchManagerPackages(
    request.authenticatedUser.id,
    request.validated.query,
  );
  sendSuccess(
    response,
    200,
    "Your packages were retrieved.",
    result.data,
    result.meta,
  );
}

export async function createManagerPackageController(request, response) {
  const packageDocument = await createManagerPackage(
    request.authenticatedUser.id,
    request.validated.body,
  );
  sendSuccess(response, 201, "Package created.", packageDocument);
}

export async function getManagerPackageController(request, response) {
  const packageDocument = await getManagerPackage(
    request.authenticatedUser.id,
    request.validated.params.packageId,
  );
  sendSuccess(response, 200, "Package retrieved.", packageDocument);
}

export async function editManagerPackageController(request, response) {
  const packageDocument = await editManagerPackage(
    request.authenticatedUser.id,
    request.validated.params.packageId,
    request.validated.body,
  );
  sendSuccess(response, 200, "Package updated.", packageDocument);
}

export async function changeManagerPackageStatusController(request, response) {
  const packageDocument = await changeManagerPackageStatus(
    request.authenticatedUser.id,
    request.validated.params.packageId,
    request.validated.body.status,
  );
  sendSuccess(response, 200, "Package status updated.", packageDocument);
}

export async function archiveManagerPackageController(request, response) {
  const packageDocument = await changeManagerPackageStatus(
    request.authenticatedUser.id,
    request.validated.params.packageId,
    "archived",
  );
  sendSuccess(response, 200, "Package archived.", packageDocument);
}

export async function uploadManagerPackageImageController(request, response) {
  const image = await uploadManagerPackageImage(
    request.authenticatedUser.id,
    request.file,
  );
  sendSuccess(response, 201, "Image uploaded.", image);
}

export async function removeUnusedManagerPackageImagesController(
  request,
  response,
) {
  const result = await removeUnusedManagerPackageImages(
    request.authenticatedUser.id,
    request.validated.body.publicIds,
  );
  sendSuccess(response, 200, "Unused images removed.", result);
}

export async function listAdminPackagesController(request, response) {
  const result = await searchAdminPackages(request.validated.query);
  sendSuccess(
    response,
    200,
    "Packages retrieved for moderation.",
    result.data,
    result.meta,
  );
}

export async function getAdminPackageController(request, response) {
  const packageDocument = await getAdminPackage(
    request.validated.params.packageId,
  );
  sendSuccess(
    response,
    200,
    "Package retrieved for moderation.",
    packageDocument,
  );
}

export async function moderatePackageStatusController(request, response) {
  const packageDocument = await moderatePackageStatus(
    request.validated.params.packageId,
    request.validated.body.status,
    request.authenticatedUser.id,
  );
  sendSuccess(
    response,
    200,
    "Package moderation status updated.",
    packageDocument,
  );
}

export async function editAdminPackageController(request, response) {
  const packageDocument = await editAdminPackage(
    request.validated.params.packageId,
    request.validated.body,
    request.authenticatedUser.id,
  );
  sendSuccess(response, 200, "Package updated.", packageDocument);
}

export async function uploadAdminPackageImageController(request, response) {
  const image = await uploadAdminPackageImage(
    request.validated.params.packageId,
    request.file,
  );
  sendSuccess(response, 201, "Image uploaded.", image);
}

export async function removeUnusedAdminPackageImagesController(
  request,
  response,
) {
  const result = await removeUnusedAdminPackageImages(
    request.validated.params.packageId,
    request.validated.body.publicIds,
  );
  sendSuccess(response, 200, "Unused images removed.", result);
}
