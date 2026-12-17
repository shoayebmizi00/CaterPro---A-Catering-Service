import { sendSuccess } from "../../utils/api-response.js";
import {
  archiveCategory,
  createCategory,
  editCategory,
  getCategories,
  getCategory,
} from "./categories.service.js";

export async function listCategories(request, response) {
  const result = await getCategories(request.validated.query);
  sendSuccess(
    response,
    200,
    "Categories retrieved.",
    result.data,
    result.meta,
  );
}

export async function getCategoryById(request, response) {
  const category = await getCategory(request.validated.params.categoryId, {
    includeInactive: request.validated.query.includeInactive === "true",
  });
  sendSuccess(response, 200, "Category retrieved.", category);
}

export async function createCategoryRecord(request, response) {
  const category = await createCategory(
    request.validated.body,
    request.authenticatedUser.id,
  );
  sendSuccess(response, 201, "Category created.", category);
}

export async function updateCategoryRecord(request, response) {
  const category = await editCategory(
    request.validated.params.categoryId,
    request.validated.body,
    request.authenticatedUser.id,
  );
  sendSuccess(response, 200, "Category updated.", category);
}

export async function deleteCategoryRecord(request, response) {
  const category = await archiveCategory(
    request.validated.params.categoryId,
    request.authenticatedUser.id,
  );
  sendSuccess(response, 200, "Category deactivated.", category);
}
