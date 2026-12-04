import { describe, expect, it, vi } from "vitest";
import { createRealtimeToken, TOKEN_TTL_SECONDS } from "./voice.service";

const config = { apiKey: "xai-secret-key", model: "grok-voice-latest", voice: "eve" };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("createRealtimeToken", () => {
  it("mints a short-lived client token without exposing the account key", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ value: "ephemeral-token", expires_at: 1_800_000_000 }));
    const token = await createRealtimeToken(config, fetchMock);

    expect(token).toEqual({ token: "ephemeral-token", expiresAt: "1800000000", model: config.model, voice: config.voice });
    expect(JSON.stringify(token)).not.toContain(config.apiKey);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.x.ai/v1/realtime/client_secrets");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${config.apiKey}`);
    expect(JSON.parse(String(init.body))).toEqual({ expires_after: { seconds: TOKEN_TTL_SECONDS } });
    expect(TOKEN_TTL_SECONDS).toBe(300);
  });

  it("maps upstream failures to a readable domain error", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: "bad key" }, 401));
    await expect(createRealtimeToken(config, fetchMock)).rejects.toThrow(/HTTP 401/);
  });

  it("rejects an unexpected response shape", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ nope: true }));
    await expect(createRealtimeToken(config, fetchMock)).rejects.toThrow(/unexpected voice token response/);
  });

  it("reports an unreachable service", async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error("dns");
    });
    await expect(createRealtimeToken(config, fetchMock)).rejects.toThrow(/Could not reach/);
  });
});
