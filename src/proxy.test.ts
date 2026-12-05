import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "./proxy";

function request(url: string, headers: Record<string, string>): NextRequest {
  return new NextRequest(new URL(url), { headers });
}

describe("proxy tunnel gate", () => {
  it("hides the UI when the request arrives through a quick tunnel", () => {
    const response = proxy(
      request("http://abc.trycloudflare.com/", { host: "abc.trycloudflare.com" }),
    );
    expect(response.status).toBe(404);
  });

  it("hides nested pages and assets through a tunnel", () => {
    const response = proxy(
      request("http://abc.trycloudflare.com/pipeline", { host: "abc.trycloudflare.com" }),
    );
    expect(response.status).toBe(404);
  });

  it("keeps the MCP endpoint reachable through a tunnel", () => {
    const response = proxy(
      request("http://abc.trycloudflare.com/api/mcp", { host: "abc.trycloudflare.com" }),
    );
    expect(response.status).toBe(200);
  });

  it("trusts the forwarded host header set by the tunnel edge", () => {
    const response = proxy(
      request("http://127.0.0.1:3010/", {
        host: "127.0.0.1:3010",
        "x-forwarded-host": "abc.trycloudflare.com",
      }),
    );
    expect(response.status).toBe(404);
  });

  it("leaves local requests untouched", () => {
    const response = proxy(request("http://localhost:3010/", { host: "localhost:3010" }));
    expect(response.status).toBe(200);
  });
});
