import { sendSuccess } from "../../utils/api-response.js";
import {
  getPublicCategories,
  getPublicPackage,
  searchPublicPackages,
} from "./public-catalog.service.js";

export async function listCategories(request, response) {
  const result = await getPublicCategories(request.validated.query);
  sendSuccess(
    response,
    200,
    "Categories retrieved.",
    result.data,
    result.meta,
  );
}

export async function listPackages(request, response) {
  const result = await searchPublicPackages(request.validated.query);
  sendSuccess(
    response,
    200,
    "Packages retrieved.",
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
