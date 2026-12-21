import { logger } from "../config/logger.js";

const registeredIndexes = new Map();

const comparableIndexOptions = [
  "unique",
  "sparse",
  "partialFilterExpression",
  "expireAfterSeconds",
  "collation",
  "hidden",
  "wildcardProjection",
  "weights",
  "default_language",
  "language_override",
  "textIndexVersion",
  "2dsphereIndexVersion",
  "bits",
  "min",
  "max",
  "bucketSize",
];

function stableSerialize(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }

  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableSerialize(value[key])}`)
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function canonicalIndexSpec(index) {
  const spec = { key: index.key };

  for (const option of comparableIndexOptions) {
    const value = index[option];
    if (
      value !== undefined &&
      !(value === false && ["unique", "sparse", "hidden"].includes(option))
    ) {
      spec[option] = value;
    }
  }

  return stableSerialize(spec);
}

async function replaceConflictingIndexes(
  collection,
  collectionName,
  indexes,
  conflictError,
) {
  const existingIndexes = await collection.listIndexes().toArray();
  const requestedByName = new Map(
    indexes.map((index) => [index.name, index]),
  );
  const conflicting = existingIndexes.filter((existing) => {
    const requested = requestedByName.get(existing.name);
    return (
      requested &&
      canonicalIndexSpec(existing) !== canonicalIndexSpec(requested)
    );
  });

  if (conflicting.length === 0) {
    throw conflictError;
  }

  for (const index of conflicting) {
    await collection.dropIndex(index.name);
    logger.warn(
      { collectionName, indexName: index.name },
      "Replaced outdated MongoDB index definition",
    );
  }

  await collection.createIndexes(indexes);
}

export function registerCollectionIndexes(collectionName, indexes) {
  if (
    typeof collectionName !== "string" ||
    !/^[a-z][a-zA-Z0-9_]*$/.test(collectionName) ||
    !Array.isArray(indexes) ||
    indexes.length === 0
  ) {
    throw new TypeError("Collection index registration is invalid.");
  }

  if (registeredIndexes.has(collectionName)) {
    throw new Error(`Indexes already registered for ${collectionName}.`);
  }

  registeredIndexes.set(collectionName, indexes);
}

export async function initializeIndexes(database) {
  for (const [collectionName, indexes] of registeredIndexes) {
    const collection = database.collection(collectionName);
    try {
      await collection.createIndexes(indexes);
    } catch (error) {
      if (error?.code !== 86) {
        throw error;
      }
      await replaceConflictingIndexes(
        collection,
        collectionName,
        indexes,
        error,
      );
    }
    logger.info(
      { collectionName, indexCount: indexes.length },
      "MongoDB indexes initialized",
    );
  }
}
