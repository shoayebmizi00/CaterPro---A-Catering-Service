import { MongoClient } from "mongodb";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/app-error.js";

let client;
let database;
let connectionPromise;
let connectionState = "disconnected";

export function getDatabase() {
  if (!database) {
    throw new AppError(
      503,
      "DATABASE_UNAVAILABLE",
      "The database is not connected.",
    );
  }

  return database;
}

export function getMongoClient() {
  if (!client) {
    throw new AppError(
      503,
      "DATABASE_UNAVAILABLE",
      "The database is not connected.",
    );
  }

  return client;
}

export async function connectDatabase({
  clientFactory = () =>
    new MongoClient(env.MONGODB_URI, {
      serverSelectionTimeoutMS: env.MONGODB_CONNECT_TIMEOUT_MS,
    }),
  databaseName = env.MONGODB_DB_NAME,
} = {}) {
  if (database) {
    return database;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionState = "connecting";
  const attempt = (async () => {
    let candidate;
    try {
      candidate = clientFactory();
      await candidate.connect();
      const candidateDatabase = candidate.db(databaseName);
      await candidateDatabase.command({ ping: 1 });
      client = candidate;
      database = candidateDatabase;
      connectionState = "connected";
      return database;
    } catch (error) {
      connectionState = "disconnected";
      if (candidate) {
        try {
          await candidate.close();
        } catch (closeError) {
          logger.warn(
            {
              errorName:
                closeError instanceof Error ? closeError.name : "UnknownError",
            },
            "Failed to close an unsuccessful MongoDB connection",
          );
        }
      }
      throw error;
    }
  })();

  connectionPromise = attempt;
  try {
    return await attempt;
  } finally {
    if (connectionPromise === attempt) {
      connectionPromise = undefined;
    }
  }
}

export async function closeDatabase() {
  const activeClient = client;
  client = undefined;
  database = undefined;
  connectionState = "disconnected";
  if (activeClient) {
    await activeClient.close();
  }
}

export function getConnectionState() {
  return connectionState;
}

export function getCollection(name) {
  if (typeof name !== "string" || !/^[a-z][a-zA-Z0-9_]*$/.test(name)) {
    throw new AppError(
      400,
      "INVALID_COLLECTION",
      "The collection name is invalid.",
    );
  }

  return getDatabase().collection(name);
}
