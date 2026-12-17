import { getDatabaseHealth } from "../database/health.js";

export async function getHealthStatus() {
  return {
    application: { status: "ok" },
    database: { status: await getDatabaseHealth() },
  };
}
