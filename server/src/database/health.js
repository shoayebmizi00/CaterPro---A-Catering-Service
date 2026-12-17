import { logger } from "../config/logger.js";
import { getConnectionState, getDatabase } from "./connection.js";

export async function getDatabaseHealth() {
  if (getConnectionState() !== "connected") {
    return getConnectionState();
  }

  try {
    await getDatabase().command({ ping: 1 });
    return "connected";
  } catch (error) {
    logger.warn(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorCode: error?.code,
      },
      "MongoDB health probe failed",
    );
    return "disconnected";
  }
}
