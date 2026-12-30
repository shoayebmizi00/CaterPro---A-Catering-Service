import { Decimal128 } from "mongodb";
import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";
import { toBetterAuthMongoId } from "../../utils/better-auth-id.js";
import { toObjectId } from "../../utils/object-id.js";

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
  {
    key: { publicationStatus: 1, managerId: 1, categoryId: 1 },
    name: "public_package_active_owners",
  },
  {
    key: { managerId: 1, publicationStatus: 1, updatedAt: -1 },
    name: "manager_package_dashboard",
  },
  {
    key: { publicationStatus: 1, updatedAt: -1, _id: -1 },
    name: "admin_package_moderation",
  },
]);

registerCollectionIndexes("packageAssets", [
  {
    key: { publicId: 1 },
    name: "uniq_package_asset_public_id",
    unique: true,
  },
  {
    key: { managerId: 1, createdAt: -1 },
    name: "package_assets_by_manager",
  },
]);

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
  additionalInformation: 1,
  publicationStatus: 1,
  isFeatured: 1,
  isActive: 1,
  createdAt: 1,
  updatedAt: 1,
};

function packagePrice(value) {
  return value instanceof Decimal128 ? value.toString() : String(value ?? "0");
}

function serializePackage(packageDocument, category, manager) {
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
    ...(manager
      ? {
          manager: {
            name: manager.name,
            image: manager.image ?? null,
            businessProfile: manager.businessProfile
              ? {
                  name: manager.businessProfile.name,
                  description: manager.businessProfile.description ?? "",
                  imageUrl: manager.businessProfile.imageUrl ?? null,
                }
              : null,
          },
        }
      : {}),
  };
}

function serializeMenuCategory(category) {
  const normalized = String(category ?? "Other")
    .trim()
    .toLowerCase();
  return (
    {
      appetizer: "Appetizer",
      starter: "Appetizer",
      main: "Main Course",
      "main course": "Main Course",
      maincourse: "Main Course",
      dessert: "Dessert",
      beverage: "Beverage",
      other: "Other",
    }[normalized] ?? "Other"
  );
}

function emptyPage(query) {
  return {
    data: [],
    meta: {
      page: query.page,
      limit: query.limit,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  };
}

async function findActiveCategoryIds(categoryId) {
  const categories = getCollection("categories");
  if (categoryId) {
    const category = await categories.findOne(
      { _id: toObjectId(categoryId, "categoryId"), isActive: true },
      { projection: { _id: 1 } },
    );
    return category ? [category._id] : [];
  }

  const documents = await categories
    .find({ isActive: true }, { projection: { _id: 1 } })
    .toArray();
  return documents.map(({ _id }) => _id);
}

async function findActiveManagerIds() {
  const managers = await getCollection("users")
    .find({ role: "manager", status: "active" }, { projection: { _id: 1 } })
    .toArray();
  return managers.map(({ _id }) => String(_id));
}

async function loadCategories(categoryIds) {
  const categories = await getCollection("categories")
    .find(
      { _id: { $in: categoryIds }, isActive: true },
      {
        projection: { name: 1, slug: 1 },
      },
    )
    .toArray();
  return new Map(
    categories.map((category) => [String(category._id), category]),
  );
}

export async function listPublishedPackages(
  query,
  { featuredOnly = false } = {},
) {
  const [categoryIds, managerIds] = await Promise.all([
    findActiveCategoryIds(query.categoryId),
    findActiveManagerIds(),
  ]);
  if (categoryIds.length === 0 || managerIds.length === 0) {
    return emptyPage(query);
  }

  const filter = {
    publicationStatus: "published",
    isActive: { $ne: false },
    categoryId: { $in: categoryIds },
    managerId: { $in: managerIds },
  };
  if (featuredOnly) filter.isFeatured = true;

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
      isActive: { $ne: false },
    },
    { projection: PACKAGE_PROJECTION },
  );

  if (!packageDocument) {
    return null;
  }

  const category = await getCollection("categories").findOne(
    { _id: packageDocument.categoryId, isActive: true },
    { projection: { name: 1, slug: 1 } },
  );
  const managerDocument = await getCollection("users").findOne(
    {
      _id: toBetterAuthMongoId(packageDocument.managerId),
      role: "manager",
      status: "active",
    },
    {
      projection: {
        name: 1,
        image: 1,
        businessProfile: 1,
      },
    },
  );
  if (!category || !managerDocument) {
    return null;
  }
  const summary = serializePackage(packageDocument, category, managerDocument);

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
              image,
              isVegetarian,
              isIncluded,
            }) => ({
              name,
              description: description ?? "",
              category: menuCategory ?? "",
              isVegetarian: isVegetarian === true,
              isIncluded: isIncluded !== false,
              image: image
                ? {
                    url: image.url,
                    width: image.width,
                    height: image.height,
                  }
                : null,
            }),
          )
      : [],
    additionalInformation: packageDocument.additionalInformation ?? "",
    manager: summary.manager,
  };
}

function serializeManagerPackage(packageDocument, category) {
  return {
    ...serializePackage(packageDocument, category),
    images: Array.isArray(packageDocument.images)
      ? packageDocument.images
          .slice()
          .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
          .map(({ publicId, url, width, height, sortOrder }) => ({
            publicId,
            url,
            width,
            height,
            sortOrder,
          }))
      : [],
    additionalInformation: packageDocument.additionalInformation ?? "",
    publicationStatus: packageDocument.publicationStatus,
    isActive: packageDocument.isActive !== false,
    menuItems: Array.isArray(packageDocument.menuItems)
      ? packageDocument.menuItems
          .slice()
          .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
          .map((item) => ({
            name: item.name,
            description: item.description ?? "",
            category: serializeMenuCategory(item.category),
            image: item.image
              ? {
                  publicId: item.image.publicId,
                  url: item.image.url,
                  width: item.image.width,
                  height: item.image.height,
                }
              : null,
            sortOrder: item.sortOrder ?? 0,
          }))
      : [],
  };
}

export async function findActivePackageCategory(categoryId) {
  return getCollection("categories").findOne({
    _id: toObjectId(categoryId, "categoryId"),
    isActive: true,
  });
}

export async function insertManagerPackage(managerId, input) {
  const now = new Date();
  const packageDocument = {
    ...input,
    managerId,
    currency: "BDT",
    isFeatured: false,
    isActive: input.publicationStatus === "published",
    createdAt: now,
    updatedAt: now,
  };
  const result = await getCollection("packages").insertOne(packageDocument);
  return serializeManagerPackage(
    { ...packageDocument, _id: result.insertedId },
    await getCollection("categories").findOne({
      _id: packageDocument.categoryId,
    }),
  );
}

export async function listManagerPackages(managerId, query) {
  const filter = { managerId };
  if (query.status) filter.publicationStatus = query.status;
  if (query.q) {
    const escapedSearch = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: escapedSearch, $options: "i" };
  }

  const packagesCollection = getCollection("packages");
  const [documents, total] = await Promise.all([
    packagesCollection
      .find(filter, { projection: PACKAGE_PROJECTION })
      .sort({ updatedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    packagesCollection.countDocuments(filter),
  ]);
  const categoryIds = [
    ...new Map(
      documents.map((document) => [
        String(document.categoryId),
        document.categoryId,
      ]),
    ).values(),
  ];
  const categories = await getCollection("categories")
    .find({ _id: { $in: categoryIds } }, { projection: { name: 1, slug: 1 } })
    .toArray();
  const categoriesById = new Map(
    categories.map((category) => [String(category._id), category]),
  );

  return {
    data: documents.map((document) =>
      serializeManagerPackage(
        document,
        categoriesById.get(String(document.categoryId)),
      ),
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

export async function listAdminPackages(query) {
  const filter = {};
  if (query.status) filter.publicationStatus = query.status;
  if (query.categoryId) {
    filter.categoryId = toObjectId(query.categoryId, "categoryId");
  }
  if (query.managerId) filter.managerId = query.managerId;
  if (query.q) {
    const escapedSearch = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: escapedSearch, $options: "i" };
  }
  const packagesCollection = getCollection("packages");
  const [documents, total] = await Promise.all([
    packagesCollection
      .find(filter, { projection: PACKAGE_PROJECTION })
      .sort({ updatedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .toArray(),
    packagesCollection.countDocuments(filter),
  ]);
  const categoryIds = [
    ...new Map(
      documents.map((document) => [
        String(document.categoryId),
        document.categoryId,
      ]),
    ).values(),
  ];
  const categories = await getCollection("categories")
    .find({ _id: { $in: categoryIds } }, { projection: { name: 1, slug: 1 } })
    .toArray();
  const categoriesById = new Map(
    categories.map((category) => [String(category._id), category]),
  );
  const managerIds = [
    ...new Set(documents.map((document) => document.managerId).filter(Boolean)),
  ];
  const managers = await getCollection("users")
    .find(
      { _id: { $in: managerIds.map(toBetterAuthMongoId) } },
      {
        projection: {
          name: 1,
          email: 1,
          status: 1,
          businessProfile: 1,
        },
      },
    )
    .toArray();
  const managersById = new Map(
    managers.map((manager) => [String(manager._id), manager]),
  );
  return {
    data: documents.map((document) => {
      const manager = managersById.get(String(toBetterAuthMongoId(document.managerId)));
      return {
        ...serializeManagerPackage(
          document,
          categoriesById.get(String(document.categoryId)),
        ),
        manager: manager
          ? {
              id: String(manager._id),
              name: manager.name,
              email: manager.email,
              status: manager.status ?? "active",
              businessName: manager.businessProfile?.name ?? null,
            }
          : null,
      };
    }),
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

export async function findManagerPackage(managerId, packageId) {
  const packageDocument = await getCollection("packages").findOne(
    { _id: toObjectId(packageId, "packageId"), managerId },
    { projection: PACKAGE_PROJECTION },
  );
  if (!packageDocument) return null;

  const category = await getCollection("categories").findOne(
    { _id: packageDocument.categoryId },
    { projection: { name: 1, slug: 1 } },
  );
  return serializeManagerPackage(packageDocument, category);
}

export async function findPackageForAdmin(packageId) {
  const packageDocument = await getCollection("packages").findOne(
    { _id: toObjectId(packageId, "packageId") },
    { projection: PACKAGE_PROJECTION },
  );
  if (!packageDocument) return null;
  const category = await getCollection("categories").findOne(
    { _id: packageDocument.categoryId },
    { projection: { name: 1, slug: 1 } },
  );
  const managerId = toBetterAuthMongoId(packageDocument.managerId);
  const manager = await getCollection("users").findOne(
    { _id: managerId },
    { projection: { name: 1, email: 1, status: 1, businessProfile: 1 } },
  );
  return {
    ...serializeManagerPackage(packageDocument, category),
    manager: manager
      ? {
          id: String(manager._id),
          name: manager.name,
          email: manager.email,
          status: manager.status ?? "active",
          businessName: manager.businessProfile?.name ?? null,
        }
      : null,
  };
}

export async function findAdminPackageRecord(packageId) {
  return getCollection("packages").findOne(
    { _id: toObjectId(packageId, "packageId") },
    { projection: PACKAGE_PROJECTION },
  );
}

export async function updateAdminPackage(packageId, changes) {
  const updated = await getCollection("packages").findOneAndUpdate(
    { _id: toObjectId(packageId, "packageId") },
    {
      $set: {
        ...changes,
        isActive: changes.publicationStatus === "published",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after", projection: PACKAGE_PROJECTION },
  );
  if (!updated) return null;
  const category = await getCollection("categories").findOne({
    _id: updated.categoryId,
  });
  return serializeManagerPackage(updated, category);
}

export async function updateAdminPackageStatus(packageId, status) {
  const updated = await getCollection("packages").findOneAndUpdate(
    { _id: toObjectId(packageId, "packageId") },
    {
      $set: {
        publicationStatus: status,
        isActive: status === "published",
        ...(status !== "published" ? { isFeatured: false } : {}),
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after", projection: PACKAGE_PROJECTION },
  );
  if (!updated) return null;
  const category = await getCollection("categories").findOne({
    _id: updated.categoryId,
  });
  return serializeManagerPackage(updated, category);
}

export async function updateManagerPackage(managerId, packageId, changes) {
  const updated = await getCollection("packages").findOneAndUpdate(
    {
      _id: toObjectId(packageId, "packageId"),
      managerId,
      publicationStatus: { $ne: "archived" },
    },
    {
      $set: {
        ...changes,
        isActive: changes.publicationStatus === "published",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after", projection: PACKAGE_PROJECTION },
  );
  if (!updated) return null;

  const category = await getCollection("categories").findOne({
    _id: updated.categoryId,
  });
  return serializeManagerPackage(updated, category);
}

export async function updateManagerPackageStatus(managerId, packageId, status) {
  const updated = await getCollection("packages").findOneAndUpdate(
    {
      _id: toObjectId(packageId, "packageId"),
      managerId,
      publicationStatus: { $ne: "archived" },
    },
    {
      $set: {
        publicationStatus: status,
        isActive: status === "published",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after", projection: PACKAGE_PROJECTION },
  );
  if (!updated) return null;

  const category = await getCollection("categories").findOne({
    _id: updated.categoryId,
  });
  return serializeManagerPackage(updated, category);
}

export async function archiveManagerPackage(managerId, packageId) {
  const updated = await getCollection("packages").findOneAndUpdate(
    {
      _id: toObjectId(packageId, "packageId"),
      managerId,
      publicationStatus: { $ne: "archived" },
    },
    {
      $set: {
        publicationStatus: "archived",
        isActive: false,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after", projection: PACKAGE_PROJECTION },
  );
  if (!updated) return null;

  const category = await getCollection("categories").findOne({
    _id: updated.categoryId,
  });
  return serializeManagerPackage(updated, category);
}

export async function insertPackageAsset(asset) {
  await getCollection("packageAssets").insertOne(asset);
}

export async function findOwnedPackageAssets(managerId, publicIds) {
  if (publicIds.length === 0) return [];
  return getCollection("packageAssets")
    .find({ managerId, publicId: { $in: publicIds } })
    .toArray();
}

export async function findUnreferencedPackageAssets(managerId, publicIds) {
  if (publicIds.length === 0) return [];
  const [assets, packageReferences, bookingReferences] = await Promise.all([
    findOwnedPackageAssets(managerId, publicIds),
    getCollection("packages")
      .find(
        {
          managerId,
          $or: [
            { "images.publicId": { $in: publicIds } },
            { "menuItems.image.publicId": { $in: publicIds } },
          ],
        },
        {
          projection: {
            "images.publicId": 1,
            "menuItems.image.publicId": 1,
          },
        },
      )
      .toArray(),
    getCollection("bookings")
      .find(
        {
          managerId,
          $or: [
            { "packageSnapshot.images.publicId": { $in: publicIds } },
            { "packageSnapshot.menuItems.image.publicId": { $in: publicIds } },
            { "menuSnapshot.image.publicId": { $in: publicIds } },
          ],
        },
        {
          projection: {
            "packageSnapshot.images.publicId": 1,
            "packageSnapshot.menuItems.image.publicId": 1,
            "menuSnapshot.image.publicId": 1,
          },
        },
      )
      .toArray(),
  ]);
  const usedIds = new Set(
    [...packageReferences, ...bookingReferences].flatMap(
      (referenceDocument) => {
        const packageData = referenceDocument.packageSnapshot
          ? referenceDocument.packageSnapshot
          : referenceDocument;
        const menuItems =
          referenceDocument.menuSnapshot ?? packageData.menuItems ?? [];
        return [
          ...(packageData.images ?? []).map((image) => image.publicId),
          ...menuItems.map((item) => item.image?.publicId),
        ];
      },
    ),
  );
  return assets.filter((asset) => !usedIds.has(asset.publicId));
}

export async function removePackageAsset(managerId, publicId) {
  await getCollection("packageAssets").deleteOne({ managerId, publicId });
}
