import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { callGemini } = await import(
  "../src/modules/ai/gemini.provider.js"
);

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("Gemini provider", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the API key in a header, never in the URL, and returns the model text", async () => {
    fetch.mockResolvedValue(
      jsonResponse(200, {
        candidates: [
          { content: { parts: [{ text: '{"answer":"ok"}' }] } },
        ],
      }),
    );

    const text = await callGemini({ prompt: "test prompt" });
    expect(text).toBe('{"answer":"ok"}');

    const [url, init] = fetch.mock.calls[0];
    expect(url).not.toMatch(/key=/i);
    expect(url).not.toContain("AIza");
    expect(url).toContain(":generateContent");
    expect(init.headers["x-goog-api-key"]).toBeTruthy();
    expect(init.headers["Content-Type"]).toBe("application/json");

    const body = JSON.parse(init.body);
    expect(body.systemInstruction.parts[0].text).toMatch(/Never invent/);
    expect(body.contents[0].parts[0].text).toBe("test prompt");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
  });

  it("maps HTTP errors and blocked responses to AI_PROVIDER_UNAVAILABLE", async () => {
    fetch.mockResolvedValue(jsonResponse(500, { error: "boom" }));
    await expect(callGemini({ prompt: "x" })).rejects.toMatchObject({
      code: "AI_PROVIDER_UNAVAILABLE",
    });

    fetch.mockResolvedValue(
      jsonResponse(200, { promptFeedback: { blockReason: "SAFETY" } }),
    );
    await expect(callGemini({ prompt: "x" })).rejects.toMatchObject({
      code: "AI_PROVIDER_UNAVAILABLE",
    });

    fetch.mockResolvedValue(jsonResponse(200, { candidates: [] }));
    await expect(callGemini({ prompt: "x" })).rejects.toMatchObject({
      code: "AI_PROVIDER_UNAVAILABLE",
    });
  });

  it("maps aborts/timeouts and network failures to AI_PROVIDER_UNAVAILABLE", async () => {
    const abortError = new Error("This operation was aborted");
    abortError.name = "AbortError";
    fetch.mockRejectedValue(abortError);
    await expect(callGemini({ prompt: "x" })).rejects.toMatchObject({
      code: "AI_PROVIDER_UNAVAILABLE",
    });

    fetch.mockRejectedValue(new TypeError("fetch failed"));
    await expect(callGemini({ prompt: "x" })).rejects.toMatchObject({
      code: "AI_PROVIDER_UNAVAILABLE",
    });
  });
});
