import { describe, expect, it, vi } from "vitest";
import {
  connectDatabase,
  getCollection,
  getConnectionState,
  getDatabase,
} from "../src/database/connection.js";
import { AppError } from "../src/utils/app-error.js";

describe("MongoDB connection lifecycle", () => {
  it("records and reports a failed connection without leaking its details", async () => {
    const connectionError = new Error("private connection string");
    const client = {
      connect: vi.fn().mockRejectedValue(connectionError),
      close: vi.fn().mockResolvedValue(undefined),
    };

    await expect(connectDatabase({ clientFactory: () => client })).rejects.toBe(
      connectionError,
    );

    expect(client.close).toHaveBeenCalledOnce();
    expect(getConnectionState()).toBe("disconnected");
    expect(() => getDatabase()).toThrow(AppError);
  });

  it("rejects unsafe collection names", () => {
    expect(() => getCollection("$where")).toThrow(
      expect.objectContaining({ code: "INVALID_COLLECTION" }),
    );
  });
});
