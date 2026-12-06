import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";

import { isLocalHost, proxy } from "./proxy";

function request(url: string, headers: Record<string, string>, method = "GET"): NextRequest {
  return new NextRequest(new URL(url), { headers, method });
}

afterEach(() => {
  delete process.env.PUBLIC_UI_HOSTS;
  delete process.env.OPERATOR_USERNAME;
  delete process.env.OPERATOR_PASSWORD_SHA256;
  delete process.env.ACCESS_TEAM_DOMAIN;
  delete process.env.ACCESS_AUD;
  delete process.env.ACCESS_ALLOWED_EMAILS;
  delete process.env.DISABLE_LOCAL_TRUST;
});

describe("proxy public-host gate", () => {
  it("hides the UI when the request arrives through any public tunnel", async () => {
    const response = await proxy(
      request("http://abc.trycloudflare.com/", { host: "abc.trycloudflare.com" }),
    );
    expect(response.status).toBe(404);
  });

  it("hides nested pages and assets through a tunnel", async () => {
    const response = await proxy(
      request("http://abc.lhr.life/pipeline", { host: "abc.lhr.life" }),
    );
    expect(response.status).toBe(404);
  });

  it("keeps the MCP endpoint reachable from any host", async () => {
    const response = await proxy(
      request("http://abc.lhr.life/api/mcp", { host: "abc.lhr.life" }),
    );
    expect(response.status).toBe(200);
  });

  it("trusts the forwarded host header set by a tunnel edge", async () => {
    const response = await proxy(
      request("http://127.0.0.1:3010/", {
        host: "127.0.0.1:3010",
        "x-forwarded-host": "abc.trycloudflare.com",
      }),
    );
    expect(response.status).toBe(404);
  });

  it("leaves local requests untouched", async () => {
    expect((await proxy(request("http://localhost:3010/", { host: "localhost:3010" }))).status).toBe(200);
    expect((await proxy(request("http://192.168.1.20:3010/", { host: "192.168.1.20:3010" }))).status).toBe(200);
  });

  it("recognises loopback and private addresses", async () => {
    expect(isLocalHost("127.0.0.1")).toBe(true);
    expect(isLocalHost("[::1]")).toBe(true);
    expect(isLocalHost("10.0.0.16")).toBe(true);
    expect(isLocalHost("172.20.5.4")).toBe(true);
    expect(isLocalHost("172.32.0.1")).toBe(false);
    expect(isLocalHost("example.com")).toBe(false);
  });

  it("fails closed on a public host without operator credentials configured", async () => {
    process.env.PUBLIC_UI_HOSTS = "app.example.com, other.example.com";
    const response = await proxy(
      request("https://app.example.com/", { host: "app.example.com" }),
    );
    expect(response.status).toBe(503);
  });

  it("requires operator Basic authentication on a public host", async () => {
    process.env.PUBLIC_UI_HOSTS = "app.example.com";
    process.env.OPERATOR_USERNAME = "operator";
    process.env.OPERATOR_PASSWORD_SHA256 = createHash("sha256")
      .update("correct horse")
      .digest("hex");

    expect(
      (await proxy(request("https://app.example.com/", { host: "app.example.com" }))).status,
    ).toBe(401);
    expect(
      (await proxy(
        request("https://app.example.com/", {
          host: "app.example.com",
          authorization: `Basic ${Buffer.from("operator:wrong").toString("base64")}`,
        }),
      )).status,
    ).toBe(401);
    expect(
      (await proxy(
        request("https://app.example.com/", {
          host: "app.example.com",
          authorization: `Basic ${Buffer.from("operator:correct horse").toString("base64")}`,
        }),
      )).status,
    ).toBe(200);
  });
});

describe("proxy forwarded-host spoofing", () => {
  it("ignores X-Forwarded-Host: localhost on a public host", async () => {
    const response = await proxy(
      request("https://land-forge.example.workers.dev/", {
        host: "land-forge.example.workers.dev",
        "x-forwarded-host": "localhost",
      }),
    );
    expect(response.status).toBe(404);
  });

  it("ignores a private-address forwarded host on a gated public host", async () => {
    process.env.PUBLIC_UI_HOSTS = "app.example.com";
    process.env.ACCESS_TEAM_DOMAIN = "example.cloudflareaccess.com";
    process.env.ACCESS_AUD = "test-aud";
    process.env.ACCESS_ALLOWED_EMAILS = "owner@example.com";
    const response = await proxy(
      request("https://app.example.com/pipeline", {
        host: "app.example.com",
        "x-forwarded-host": "127.0.0.1",
      }),
    );
    expect(response.status).toBe(401);
  });

  it("gives no local bypass when DISABLE_LOCAL_TRUST=1", async () => {
    process.env.DISABLE_LOCAL_TRUST = "1";
    const response = await proxy(request("http://localhost:3010/", { host: "localhost:3010" }));
    expect(response.status).toBe(404);
  });
});

describe("proxy public visitor paths", () => {
  const gated = () => {
    process.env.PUBLIC_UI_HOSTS = "app.example.com";
    process.env.ACCESS_TEAM_DOMAIN = "example.cloudflareaccess.com";
    process.env.ACCESS_AUD = "test-aud";
    process.env.ACCESS_ALLOWED_EMAILS = "owner@example.com";
  };

  it("serves /visit, /showcase and their assets without the owner gate", async () => {
    gated();
    for (const path of ["/visit", "/showcase", "/assets/office/office-web-f9523c41.glb", "/_next/static/chunks/app.js"]) {
      expect((await proxy(request(`https://app.example.com${path}`, { host: "app.example.com" }))).status).toBe(200);
    }
  });

  it("accepts the visit form POST only at /api/visit", async () => {
    gated();
    expect((await proxy(request("https://app.example.com/api/visit", { host: "app.example.com" }, "POST"))).status).toBe(200);
    expect((await proxy(request("https://app.example.com/showcase", { host: "app.example.com" }, "POST"))).status).toBe(405);
    expect((await proxy(request("https://app.example.com/api/visit", { host: "app.example.com" }, "DELETE"))).status).toBe(405);
  });

  it("refuses server actions smuggled through a public page", async () => {
    gated();
    const smuggled = request("https://app.example.com/visit", { host: "app.example.com", "next-action": "abc123" }, "POST");
    expect((await proxy(smuggled)).status).toBe(403);
    const viaGet = request("https://app.example.com/showcase", { host: "app.example.com", "next-action": "abc123" });
    expect((await proxy(viaGet)).status).toBe(403);
  });

  it("keeps the owner gate on everything else, including look-alike paths", async () => {
    gated();
    for (const path of ["/visitors", "/office", "/showcase/", "/visit/x", "/assets", "/api/visit/x", "/pipeline"]) {
      expect((await proxy(request(`https://app.example.com${path}`, { host: "app.example.com" }))).status).toBe(401);
    }
  });
});

describe("proxy Cloudflare Access gate", () => {
  it("rejects spoofed Access headers without a verifiable JWT", async () => {
    process.env.PUBLIC_UI_HOSTS = "app.example.com";
    process.env.ACCESS_TEAM_DOMAIN = "example.cloudflareaccess.com";
    process.env.ACCESS_AUD = "test-aud";
    process.env.ACCESS_ALLOWED_EMAILS = "owner@example.com";
    const response = await proxy(
      request("https://app.example.com/", {
        host: "app.example.com",
        "cf-access-authenticated-user-email": "owner@example.com",
        "cf-access-jwt-assertion": "not.a.jwt",
      }),
    );
    expect(response.status).toBe(401);
  });

  it("does not fail closed as unconfigured when only Access is configured", async () => {
    process.env.PUBLIC_UI_HOSTS = "app.example.com";
    process.env.ACCESS_TEAM_DOMAIN = "example.cloudflareaccess.com";
    process.env.ACCESS_AUD = "test-aud";
    process.env.ACCESS_ALLOWED_EMAILS = "owner@example.com";
    const response = await proxy(request("https://app.example.com/", { host: "app.example.com" }));
    expect(response.status).toBe(401);
  });
});
