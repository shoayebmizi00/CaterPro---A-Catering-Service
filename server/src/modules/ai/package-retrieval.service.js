import { getCollection } from "../../database/connection.js";
import { Decimal128 } from "mongodb";

export const SUPPORTED_CURRENCY = "BDT";

const MENU_CATEGORY_LABELS = {
  appetizer: "Appetizer",
  starter: "Appetizer",
  main: "Main Course",
  "main course": "Main Course",
  maincourse: "Main Course",
  dessert: "Dessert",
  beverage: "Beverage",
  other: "Other",
};

function decimalAmount(value) {
  if (value instanceof Decimal128) return value.toString();
  if (typeof value === "number") return value.toFixed(2);
  return String(value ?? "0");
}

function parseDecimal(value) {
  if (typeof value !== "string" || !/^\d+(?:\.\d{1,2})?$/.test(value)) {
    return null;
  }
  return Number(value);
}

function normalizeMenuCategory(category) {
  const normalized = String(category ?? "Other")
    .trim()
    .toLowerCase();
  return MENU_CATEGORY_LABELS[normalized] ?? "Other";
}

function sanitizeMenuItems(menuItems) {
  return (Array.isArray(menuItems) ? menuItems : [])
    .slice()
    .sort(
      (left, right) =>
        Number(left?.sortOrder ?? 0) - Number(right?.sortOrder ?? 0),
    )
    .filter(
      (item) => typeof item?.name === "string" && item.name.trim().length > 0,
    )
    .slice(0, 20)
    .map((item) => ({
      name: item.name.trim(),
      description:
        typeof item.description === "string" ? item.description.trim() : "",
      category: normalizeMenuCategory(item.category),
      isVegetarian: item.isVegetarian === true,
      isIncluded: item.isIncluded !== false,
    }));
}

function sanitizeImageUrls(images) {
  return (Array.isArray(images) ? images : [])
    .slice()
    .sort(
      (left, right) =>
        Number(left?.sortOrder ?? 0) - Number(right?.sortOrder ?? 0),
    )
    .map((image) => (typeof image === "string" ? image : image?.url))
    .filter(
      (url) => typeof url === "string" && /^https:\/\//i.test(url.trim()),
    )
    .slice(0, 3);
}

/**
 * Loads only package records a customer is publicly allowed to see:
 * published + active packages in active categories from active managers.
 * Prices and meal details are calculated from the stored package document,
 * never from model output.
 */
export async function retrieveGroundedPackages({ guestCount, budget }) {
  const categories = await getCollection("categories")
    .find({ isActive: true }, { projection: { _id: 1, name: 1 } })
    .toArray();
  if (categories.length === 0) return [];
  const categoryIds = categories.map((category) => category._id);
  const categoryNames = new Map(
    categories.map((category) => [
      String(category._id),
      String(category.name ?? ""),
    ]),
  );

  const managers = await getCollection("users")
    .find(
      { role: "manager", status: "active" },
      { projection: { _id: 1 } },
    )
    .toArray();
  const managerIds = managers.map((manager) => String(manager._id));
  if (managerIds.length === 0) return [];

  const documents = await getCollection("packages")
    .find(
      {
        publicationStatus: "published",
        isActive: { $ne: false },
        categoryId: { $in: categoryIds },
        managerId: { $in: managerIds },
      },
      {
        projection: {
          name: 1,
          description: 1,
          categoryId: 1,
          images: 1,
          pricePerPerson: 1,
          currency: 1,
          minGuestCount: 1,
          maxGuestCount: 1,
          menuItems: 1,
        },
      },
    )
    .sort({ pricePerPerson: 1, createdAt: -1 })
    .limit(100)
    .toArray();

  const guests = Number.isInteger(Number(guestCount)) && Number(guestCount) > 0
    ? Number(guestCount)
    : null;
  const budgetNumber = budget === null || budget === undefined
    ? null
    : parseDecimal(String(budget));

  return documents
    .map((document) => {
      const price = parseDecimal(decimalAmount(document.pricePerPerson));
      if (price === null) return null;

      const currency = String(document.currency ?? SUPPORTED_CURRENCY)
        .trim()
        .toUpperCase();
      // The customer budget is expressed in BDT; never compare across currencies.
      if (currency !== SUPPORTED_CURRENCY) return null;

      const rawMinimum = Number(document.minGuestCount);
      const minimumGuestCount =
        Number.isInteger(rawMinimum) && rawMinimum > 0 ? rawMinimum : 1;
      const rawMaximum =
        document.maxGuestCount === undefined || document.maxGuestCount === null
          ? null
          : Number(document.maxGuestCount);
      const maxGuestCount =
        rawMaximum !== null &&
        Number.isInteger(rawMaximum) &&
        rawMaximum >= minimumGuestCount
          ? rawMaximum
          : null;

      const estimatedTotal = guests ? price * guests : null;
      const fitsGuestMinimum = !guests || guests >= minimumGuestCount;
      const fitsGuestMaximum =
        !guests || maxGuestCount === null || guests <= maxGuestCount;
      const fitsBudget =
        budgetNumber === null ||
        estimatedTotal === null ||
        estimatedTotal <= budgetNumber;

      return {
        id: String(document._id),
        name: String(document.name),
        description: String(document.description ?? ""),
        categoryName: categoryNames.get(String(document.categoryId)) || "Other",
        currency,
        pricePerPerson: price.toFixed(2),
        minimumGuestCount,
        maxGuestCount,
        estimatedTotal:
          estimatedTotal === null ? null : estimatedTotal.toFixed(2),
        fitsGuestMinimum,
        fitsGuestMaximum,
        fitsBudget,
        menuItems: sanitizeMenuItems(document.menuItems),
        images: sanitizeImageUrls(document.images),
      };
    })
    .filter(Boolean);
}
