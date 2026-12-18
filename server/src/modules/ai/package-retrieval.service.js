import { getCollection } from "../../database/connection.js";
import { Decimal128 } from "mongodb";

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

export async function retrieveGroundedPackages({ guestCount, budget }) {
  const categories = await getCollection("categories")
    .find({ isActive: true }, { projection: { _id: 1 } })
    .toArray();
  const categoryIds = categories.map((category) => category._id);
  if (categoryIds.length === 0) return [];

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
          _id: 1,
          name: 1,
          slug: 1,
          description: 1,
          categoryId: 1,
          images: 1,
          pricePerPerson: 1,
          minGuestCount: 1,
          menuItems: 1,
          additionalInformation: 1,
        },
      },
    )
    .sort({ pricePerPerson: 1, createdAt: -1 })
    .limit(100)
    .toArray();

  const categoryMap = new Map(
    (
      await getCollection("categories")
        .find(
          { _id: { $in: categoryIds } },
          { projection: { _id: 1, name: 1 } },
        )
        .toArray()
    ).map((category) => [String(category._id), category.name]),
  );

  return documents
    .map((document) => {
      const price = parseDecimal(decimalAmount(document.pricePerPerson));
      if (price === null) return null;
      const minimumGuestCount = Number(document.minGuestCount ?? 1);
      const total = guestCount ? price * guestCount : null;
      const fitsGuestMinimum =
        !guestCount || guestCount >= minimumGuestCount;
      const fitsBudget =
        !budget || total === null || total <= parseDecimal(budget);

      return {
        id: String(document._id),
        name: String(document.name),
        description: String(document.description ?? ""),
        categoryName: categoryMap.get(String(document.categoryId)) ?? "Other",
        pricePerPerson: price.toFixed(2),
        minimumGuestCount,
        estimatedTotal: total === null ? null : total.toFixed(2),
        fitsGuestMinimum,
        fitsBudget,
        menuItems: (Array.isArray(document.menuItems)
          ? document.menuItems
          : []
        )
          .slice()
          .sort(
            (left, right) =>
              Number(left.sortOrder ?? 0) - Number(right.sortOrder ?? 0),
          )
          .slice(0, 20)
          .map((item) => ({
            name: String(item.name ?? ""),
            description: String(item.description ?? ""),
            category: String(item.category ?? "Other"),
          }))
          .filter((item) => item.name),
        images: (Array.isArray(document.images) ? document.images : [])
          .slice()
          .sort(
            (left, right) =>
              Number(left.sortOrder ?? 0) - Number(right.sortOrder ?? 0),
          )
          .slice(0, 3)
          .map((image) => image.url)
          .filter(Boolean),
      };
    })
    .filter(Boolean);
}
