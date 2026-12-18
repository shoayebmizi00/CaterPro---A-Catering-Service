import { logger } from "../../config/logger.js";
import { AppError } from "../../utils/app-error.js";
import { recordAdminAudit } from "../admin/audit.repository.js";
import {
  deactivateCategory,
  findCategoryById,
  insertCategory,
  listCategories,
  updateCategory,
} from "./categories.repository.js";

export function getCategories(query) {
  return listCategories(query);
}

export async function getCategory(categoryId, { includeInactive = false } = {}) {
  const category = await findCategoryById(categoryId, { includeInactive });
  if (!category) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "The category was not found.");
  }
  return category;
}

export async function createCategory(input, actorId) {
  let category;
  try {
    category = await insertCategory(input);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        409,
        "DUPLICATE_CATEGORY_SLUG",
        "A category with this slug already exists.",
      );
    }
    throw error;
  }
  logger.info(
    { actorId, categoryId: category.id },
    "Administrator created a category",
  );
  await recordAdminAudit({
    actorId,
    action: "CATEGORY_CREATED",
    resourceType: "category",
    resourceId: category.id,
    details: { name: category.name },
  });
  return category;
}

export async function editCategory(categoryId, changes, actorId) {
  let category;
  try {
    category = await updateCategory(categoryId, changes);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        409,
        "DUPLICATE_CATEGORY_SLUG",
        "A category with this slug already exists.",
      );
    }
    throw error;
  }
  if (!category) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "The category was not found.");
  }

  logger.info(
    { actorId, categoryId, fields: Object.keys(changes) },
    "Administrator updated a category",
  );
  await recordAdminAudit({
    actorId,
    action: "CATEGORY_UPDATED",
    resourceType: "category",
    resourceId: categoryId,
    details: { fields: Object.keys(changes) },
  });
  return category;
}

export async function archiveCategory(categoryId, actorId) {
  const category = await deactivateCategory(categoryId);
  if (!category) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "The category was not found.");
  }

  logger.info({ actorId, categoryId }, "Administrator deactivated a category");
  await recordAdminAudit({
    actorId,
    action: "CATEGORY_DEACTIVATED",
    resourceType: "category",
    resourceId: categoryId,
  });
  return category;
}
