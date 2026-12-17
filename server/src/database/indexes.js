import { logger } from "../config/logger.js";

const registeredIndexes = new Map();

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
    await database.collection(collectionName).createIndexes(indexes);
    logger.info(
      { collectionName, indexCount: indexes.length },
      "MongoDB indexes initialized",
    );
  }
}
