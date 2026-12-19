import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  closeDatabase: vi.fn(),
  connectDatabase: vi.fn(),
  getDatabase: vi.fn(),
  initializeAuth: vi.fn(),
  initializeIndexes: vi.fn(),
  listen: vi.fn(),
  loggerError: vi.fn(),
  loggerInfo: vi.fn(),
}));

vi.mock("../src/app.js", () => ({
  app: { listen: mocks.listen },
}));

vi.mock("../src/auth/auth-handler.js", () => ({
  initializeAuth: mocks.initializeAuth,
}));

vi.mock("../src/database/connection.js", () => ({
  closeDatabase: mocks.closeDatabase,
  connectDatabase: mocks.connectDatabase,
  getDatabase: mocks.getDatabase,
}));

vi.mock("../src/database/indexes.js", () => ({
  initializeIndexes: mocks.initializeIndexes,
  registerCollectionIndexes: vi.fn(),
}));

vi.mock("../src/config/env.js", () => ({
  env: { NODE_ENV: "production", PORT: 5000 },
}));

vi.mock("../src/config/logger.js", () => ({
  logger: {
    error: mocks.loggerError,
    info: mocks.loggerInfo,
  },
}));

const { startServer } = await import("../src/server.js");

describe("production server startup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.closeDatabase.mockResolvedValue(undefined);
  });

  it("does not start listening when MongoDB initialization fails", async () => {
    const connectionError = new Error("database unavailable");
    mocks.connectDatabase.mockRejectedValue(connectionError);

    await expect(startServer()).rejects.toBe(connectionError);

    expect(mocks.closeDatabase).toHaveBeenCalledOnce();
    expect(mocks.listen).not.toHaveBeenCalled();
  });
});
