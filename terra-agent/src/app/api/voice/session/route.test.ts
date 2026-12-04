import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST } from "./route";

const originalKey = process.env.XAI_API_KEY;

beforeAll(() => {
  delete process.env.XAI_API_KEY;
});

afterAll(() => {
  if (originalKey === undefined) delete process.env.XAI_API_KEY;
  else process.env.XAI_API_KEY = originalKey;
});

function request(): Request {
  return new Request("http://localhost/api/voice/session", { method: "POST" });
}

describe("POST /api/voice/session", () => {
  it("fails closed when XAI_API_KEY is missing and never caches the answer", async () => {
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = (await response.json()) as { error: string };
    expect(body.error).toContain("not configured");
  });

  it("rate limits repeated attempts", async () => {
    let last = 0;
    for (let i = 0; i < 10; i += 1) last = (await POST(request())).status;
    expect(last).toBe(429);
  });
});
