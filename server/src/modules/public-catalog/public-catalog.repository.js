import { Decimal128 } from "mongodb";
import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";
import { toObjectId } from "../../utils/object-id.js";

registerCollectionIndexes("categories", [
  {
    key: { slug: 1 },
    name: "uniq_category_slug",
    unique: true,
  },
  {
    key: { isActive: 1, name: 1 },
    name: "active_category_name",
  },
  {
    key: { isActive: 1, createdAt: -1 },
    name: "active_category_recent",
  },
]);

registerCollectionIndexes("packages", [
  {
    key: { slug: 1 },
    name: "uniq_package_slug",
    unique: true,
  },
  {
    key: { publicationStatus: 1, isFeatured: -1, createdAt: -1 },
    name: "public_package_featured",
  },
  {
    key: { publicationStatus: 1, categoryId: 1, createdAt: -1 },
    name: "public_package_category",
  },
  {
    key: { publicationStatus: 1, createdAt: -1, _id: -1 },
    name: "public_package_newest",
  },
  {
    key: { publicationStatus: 1, pricePerPerson: 1 },
    name: "public_package_price",
  },
]);

const CATEGORY_PROJECTION = {
  name: 1,
  slug: 1,
  description: 1,
  image: 1,
  icon: 1,
  isActive: 1,
  createdAt: 1,
  updatedAt: 1,
};

const PACKAGE_PROJECTION = {
  categoryId: 1,
  managerId: 1,
  name: 1,
  slug: 1,
  description: 1,
  images: 1,
  pricePerPerson: 1,
  currency: 1,
  minGuestCount: 1,
  maxGuestCount: 1,
  menuItems: 1,
  publicationStatus: 1,
  isFeatured: 1,
  createdAt: 1,
  updatedAt: 1,
};

function packagePrice(value) {
  return value instanceof Decimal128 ? value.toString() : String(value ?? "0");
}

function serializeCategory(category) {
  return {
    id: String(category._id),
    name: category.name,
    slug: category.slug,
    description: category.description ?? "",
    image: category.image?.url ? { url: category.image.url } : null,
    icon: category.icon ?? null,
    isActive: category.isActive === true,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

function serializePackage(packageDocument, category) {
  return {
    id: String(packageDocument._id),
    name: packageDocument.name,
    slug: packageDocument.slug,
    description: packageDocument.description,
    images: Array.isArray(packageDocument.images)
      ? packageDocument.images
          .slice()
          .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
          .map(({ url, width, height, sortOrder }) => ({
            url,
            width,
            height,
            sortOrder,
          }))
      : [],
    pricePerPerson: packagePrice(packageDocument.pricePerPerson),
    currency: packageDocument.currency ?? "BDT",
    minGuestCount: packageDocument.minGuestCount,
    maxGuestCount: packageDocument.maxGuestCount ?? null,
    isFeatured: packageDocument.isFeatured === true,
    category: category
      ? {
          id: String(category._id),
          name: category.name,
          slug: category.slug,
        }
      : null,
    createdAt: packageDocument.createdAt,
    updatedAt: packageDocument.updatedAt,
  };
}

async function loadCategories(categoryIds) {
  if (categoryIds.length === 0) {
    return new Map();
  }

  const categories = await getCollection("categories")
    .find(
      { _id: { $in: categoryIds } },
      { projection: { name: 1, slug: 1 } },
    )
    .toArray();
  return new Map(categories.map((category) => [String(category._id), category]));
}

export async function listActiveCategories({ page, limit, sort, activeOnly }) {
  const filter = activeOnly === "false" ? {} : { isActive: true };
  const sortOrder =
    sort === "createdAt" ? { createdAt: -1, _id: -1 } : { name: 1, _id: 1 };
  const categoriesCollection = getCollection("categories");
  const [documents, total] = await Promise.all([
    categoriesCollection
      .find(filter, { projection: CATEGORY_PROJECTION })
      .sort(sortOrder)
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    categoriesCollection.countDocuments(filter),
  ]);

  return {
    data: documents.map(serializeCategory),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
}

export async function listPublishedPackages(query) {
  const filter = { publicationStatus: "published" };

  if (query.q) {
    const escapedSearch = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: escapedSearch, $options: "i" };
  }

  if (query.categoryId) {
    filter.categoryId = toObjectId(query.categoryId, "categoryId");
  }

  if (query.minPrice || query.maxPrice) {
    filter.pricePerPerson = {};
    if (query.minPrice) {
      filter.pricePerPerson.$gte = Decimal128.fromString(query.minPrice);
    }
    if (query.maxPrice) {
      filter.pricePerPerson.$lte = Decimal128.fromString(query.maxPrice);
    }
  }

  const sort = {
    price_asc: { pricePerPerson: 1, _id: 1 },
    price_desc: { pricePerPerson: -1, _id: 1 },
    newest: { createdAt: -1, _id: -1 },
    featured: { isFeatured: -1, createdAt: -1, _id: -1 },
  }[query.sort];
  const packagesCollection = getCollection("packages");
  const [documents, total] = await Promise.all([
    packagesCollection
      .find(filter, { projection: PACKAGE_PROJECTION })
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    packagesCollection.countDocuments(filter),
  ]);
  const categories = await loadCategories([
    ...new Map(
      documents.map((document) => [
        String(document.categoryId),
        document.categoryId,
      ]),
    ).values(),
  ]);

  return {
    data: documents.map((document) =>
      serializePackage(document, categories.get(String(document.categoryId))),
    ),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
      hasNextPage: query.page * query.limit < total,
      hasPreviousPage: query.page > 1,
    },
  };
}

export async function findPublishedPackageById(packageId) {
  const packageDocument = await getCollection("packages").findOne(
    {
      _id: toObjectId(packageId, "packageId"),
      publicationStatus: "published",
    },
    { projection: PACKAGE_PROJECTION },
  );

  if (!packageDocument) {
    return null;
  }

  const category = await getCollection("categories").findOne(
    { _id: packageDocument.categoryId },
    { projection: { name: 1, slug: 1 } },
  );
  const managerDocument = await getCollection("users").findOne(
    { _id: toBetterAuthMongoId(packageDocument.managerId) },
    {
      projection: {
        name: 1,
        image: 1,
      },
    },
  );
  const summary = serializePackage(packageDocument, category);

  return {
    ...summary,
    menuItems: Array.isArray(packageDocument.menuItems)
      ? packageDocument.menuItems
          .slice()
          .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
          .map(
            ({
              name,
              description,
              category: menuCategory,
              isVegetarian,
              isIncluded,
            }) => ({
              name,
              description: description ?? "",
              category: menuCategory ?? "",
              isVegetarian: isVegetarian === true,
              isIncluded: isIncluded !== false,
            }),
          )
      : [],
    manager: managerDocument
      ? {
          name: managerDocument.name,
          image: managerDocument.image ?? null,
        }
      : null,
  };
}
