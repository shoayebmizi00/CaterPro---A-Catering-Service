import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAuthClient: vi.fn((options: unknown) => options),
  inferAdditionalFields: vi.fn((fields: unknown) => ({ fields })),
  jwtClient: vi.fn(() => ({ id: "jwt" })),
}));

vi.mock("better-auth/react", () => ({
  createAuthClient: mocks.createAuthClient,
}));

vi.mock("better-auth/client/plugins", () => ({
  inferAdditionalFields: mocks.inferAdditionalFields,
  jwtClient: mocks.jwtClient,
}));

describe("auth client configuration", () => {
  it("bounds auth requests and disables session refetch on window focus", async () => {
    vi.resetModules();
    await import("@/lib/auth-client");

    expect(mocks.createAuthClient).toHaveBeenCalledTimes(1);
    const options = mocks.createAuthClient.mock.calls[0]?.[0] as {
      fetchOptions?: { credentials?: string; timeout?: number };
      sessionOptions?: { refetchOnWindowFocus?: boolean };
    };

    expect(options.fetchOptions).toMatchObject({
      credentials: "include",
      timeout: 15_000,
    });
    expect(options.sessionOptions).toEqual({ refetchOnWindowFocus: false });
  });
});
