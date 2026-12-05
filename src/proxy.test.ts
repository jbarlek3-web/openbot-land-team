import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";

import { isLocalHost, proxy } from "./proxy";

function request(url: string, headers: Record<string, string>): NextRequest {
  return new NextRequest(new URL(url), { headers });
}

afterEach(() => {
  delete process.env.PUBLIC_UI_HOSTS;
  delete process.env.OPERATOR_USERNAME;
  delete process.env.OPERATOR_PASSWORD_SHA256;
});

describe("proxy public-host gate", () => {
  it("hides the UI when the request arrives through any public tunnel", () => {
    const response = proxy(
      request("http://abc.trycloudflare.com/", { host: "abc.trycloudflare.com" }),
    );
    expect(response.status).toBe(404);
  });

  it("hides nested pages and assets through a tunnel", () => {
    const response = proxy(
      request("http://abc.lhr.life/pipeline", { host: "abc.lhr.life" }),
    );
    expect(response.status).toBe(404);
  });

  it("keeps the MCP endpoint reachable from any host", () => {
    const response = proxy(
      request("http://abc.lhr.life/api/mcp", { host: "abc.lhr.life" }),
    );
    expect(response.status).toBe(200);
  });

  it("trusts the forwarded host header set by a tunnel edge", () => {
    const response = proxy(
      request("http://127.0.0.1:3010/", {
        host: "127.0.0.1:3010",
        "x-forwarded-host": "abc.trycloudflare.com",
      }),
    );
    expect(response.status).toBe(404);
  });

  it("leaves local requests untouched", () => {
    expect(proxy(request("http://localhost:3010/", { host: "localhost:3010" })).status).toBe(200);
    expect(proxy(request("http://192.168.1.20:3010/", { host: "192.168.1.20:3010" })).status).toBe(200);
  });

  it("recognises loopback and private addresses", () => {
    expect(isLocalHost("127.0.0.1")).toBe(true);
    expect(isLocalHost("[::1]")).toBe(true);
    expect(isLocalHost("10.0.0.16")).toBe(true);
    expect(isLocalHost("172.20.5.4")).toBe(true);
    expect(isLocalHost("172.32.0.1")).toBe(false);
    expect(isLocalHost("example.com")).toBe(false);
  });

  it("fails closed on a public host without operator credentials configured", () => {
    process.env.PUBLIC_UI_HOSTS = "app.example.com, other.example.com";
    const response = proxy(
      request("https://app.example.com/", { host: "app.example.com" }),
    );
    expect(response.status).toBe(503);
  });

  it("requires operator Basic authentication on a public host", () => {
    process.env.PUBLIC_UI_HOSTS = "app.example.com";
    process.env.OPERATOR_USERNAME = "operator";
    process.env.OPERATOR_PASSWORD_SHA256 = createHash("sha256")
      .update("correct horse")
      .digest("hex");

    expect(
      proxy(request("https://app.example.com/", { host: "app.example.com" })).status,
    ).toBe(401);
    expect(
      proxy(
        request("https://app.example.com/", {
          host: "app.example.com",
          authorization: `Basic ${Buffer.from("operator:wrong").toString("base64")}`,
        }),
      ).status,
    ).toBe(401);
    expect(
      proxy(
        request("https://app.example.com/", {
          host: "app.example.com",
          authorization: `Basic ${Buffer.from("operator:correct horse").toString("base64")}`,
        }),
      ).status,
    ).toBe(200);
  });
});
