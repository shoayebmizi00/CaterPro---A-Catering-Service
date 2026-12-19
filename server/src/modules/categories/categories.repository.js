import { registerCollectionIndexes } from "../../database/indexes.js";
import { getCollection } from "../../database/connection.js";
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

function serializeCategory(category) {
  return {
    id: String(category._id),
    name: category.name,
    slug: category.slug,
    description: category.description ?? "",
    image: category.image?.url
      ? {
          url: category.image.url,
          publicId: category.image.publicId,
        }
      : null,
    icon: category.icon ?? null,
    isActive: category.isActive === true,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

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

const DEVELOPMENT_CATEGORIES = [
  {
    name: "Wedding",
    slug: "wedding",
    description: "Catering for wedding celebrations and receptions.",
  },
  {
    name: "Corporate",
    slug: "corporate",
    description: "Catering for business meetings and company events.",
  },
  {
    name: "Birthday",
    slug: "birthday",
    description: "Catering for birthday parties and family celebrations.",
  },
  {
    name: "Conference",
    slug: "conference",
    description: "Catering for conferences, seminars, and workshops.",
  },
  {
    name: "Social Gathering",
    slug: "social-gathering",
    description: "Catering for community and social events.",
  },
];

export async function seedDevelopmentCategories() {
  const categories = getCollection("categories");
  if ((await categories.countDocuments({})) > 0) return 0;

  const now = new Date();
  let insertedCount = 0;
  for (const category of DEVELOPMENT_CATEGORIES) {
    const result = await categories.updateOne(
      { slug: category.slug },
      {
        $setOnInsert: {
          ...category,
          image: null,
          icon: null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
    insertedCount += result.upsertedCount ?? 0;
  }
  return insertedCount;
}

export async function listCategories({ page, limit, activeOnly, sort }) {
  const filter = activeOnly === "false" ? {} : { isActive: true };
  const sortOrder =
    sort === "createdAt" ? { createdAt: -1, _id: -1 } : { name: 1, _id: 1 };
  const categories = getCollection("categories");
  const [documents, total] = await Promise.all([
    categories
      .find(filter, { projection: CATEGORY_PROJECTION })
      .sort(sortOrder)
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    categories.countDocuments(filter),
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

export async function findCategoryById(categoryId, { includeInactive = false } = {}) {
  const filter = { _id: toObjectId(categoryId, "categoryId") };
  if (!includeInactive) filter.isActive = true;

  const category = await getCollection("categories").findOne(filter, {
    projection: CATEGORY_PROJECTION,
  });
  return category ? serializeCategory(category) : null;
}

export async function insertCategory(input) {
  const now = new Date();
  const category = {
    ...input,
    image: input.image ?? null,
    icon: input.icon ?? null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  const result = await getCollection("categories").insertOne(category);
  return serializeCategory({ ...category, _id: result.insertedId });
}

export async function updateCategory(categoryId, changes) {
  const category = await getCollection("categories").findOneAndUpdate(
    { _id: toObjectId(categoryId, "categoryId") },
    { $set: { ...changes, updatedAt: new Date() } },
    {
      returnDocument: "after",
      projection: CATEGORY_PROJECTION,
    },
  );
  return category ? serializeCategory(category) : null;
}

export async function deactivateCategory(categoryId) {
  const category = await getCollection("categories").findOneAndUpdate(
    { _id: toObjectId(categoryId, "categoryId") },
    { $set: { isActive: false, updatedAt: new Date() } },
    {
      returnDocument: "after",
      projection: CATEGORY_PROJECTION,
    },
  );
  return category ? serializeCategory(category) : null;
}
