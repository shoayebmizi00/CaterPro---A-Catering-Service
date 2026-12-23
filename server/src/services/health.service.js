import { getDatabaseHealth } from "../database/health.js";
import { getImageStorageHealth } from "../services/image-storage.js";

export async function getHealthStatus() {
  return {
    application: { status: "ok" },
    database: { status: await getDatabaseHealth() },
    imageStorage: getImageStorageHealth(),
  };
}
