import { MongoClient } from "mongodb";
import { env } from "./env.js";
import { logger } from "./logger.js";

let client;
let database;
let connectionState = "disconnected";

export async function connectDatabase() {
  if (database) {
    return database;
  }

  connectionState = "connecting";
  const candidate = new MongoClient(env.MONGODB_URI, {
    serverSelectionTimeoutMS: env.MONGODB_CONNECT_TIMEOUT_MS,
  });

  try {
    await candidate.connect();
    const candidateDatabase = candidate.db(env.MONGODB_DB_NAME);
    await candidateDatabase.command({ ping: 1 });
    client = candidate;
    database = candidateDatabase;
    connectionState = "connected";
    return database;
  } catch (error) {
    connectionState = "disconnected";
    try {
      await candidate.close();
    } catch (closeError) {
      logger.warn(
        { errorName: closeError instanceof Error ? closeError.name : "UnknownError" },
        "Failed to close an unsuccessful MongoDB connection",
      );
    }
    throw error;
  }
}

export function getDatabase() {
  if (!database) {
    throw new Error("MongoDB has not been connected.");
  }

  return database;
}

export async function getDatabaseStatus() {
  if (!database || !client) {
    return "disconnected";
  }

  try {
    await database.command({ ping: 1 });
    connectionState = "connected";
  } catch (error) {
    connectionState = "disconnected";
    logger.warn(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "MongoDB health probe failed",
    );
  }

  return connectionState;
}

export async function closeDatabase() {
  if (client) {
    const activeClient = client;
    client = undefined;
    database = undefined;
    connectionState = "disconnected";
    await activeClient.close();
  }
}
