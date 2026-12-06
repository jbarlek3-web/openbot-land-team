import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";

const root = process.cwd();
type HeaderMap = Record<string, Record<string, string>>;

async function headerMap(): Promise<HeaderMap> {
  const rules = (await nextConfig.headers?.()) ?? [];
  const map: HeaderMap = {};
  for (const rule of rules) {
    map[rule.source] = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
  }
  return map;
}

function header(headers: HeaderMap, source: string, key: string): string {
  const value = headers[source]?.[key];
  if (value === undefined) throw new Error(`missing header ${key} on ${source}`);
  return value;
}

describe("security headers", () => {
  it("denies framing and MIME sniffing on every route", async () => {
    const headers = await headerMap();
    expect(header(headers, "/:path*", "X-Frame-Options")).toBe("DENY");
    expect(header(headers, "/:path*", "X-Content-Type-Options")).toBe("nosniff");
    expect(header(headers, "/:path*", "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
  });

  it("locks the CSP to self plus the Grok Voice endpoints", async () => {
    const csp = header(await headerMap(), "/:path*", "Content-Security-Policy");
    expect(csp).toContain("default-src 'self'");
    // blob: is same-origin only: GLTFLoader decodes the office model's embedded textures through it.
    expect(csp).toContain("connect-src 'self' blob: https://api.x.ai wss://api.x.ai");
    // WebAssembly for the office Meshopt decoder; JavaScript eval stays off in production.
    expect(csp).toContain("'wasm-unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("connect-src *");
  });

  it("allows microphone only for this origin", async () => {
    const policy = header(await headerMap(), "/:path*", "Permissions-Policy");
    expect(policy).toContain("microphone=(self)");
    expect(policy).toContain("camera=()");
  });

  it("serves the service worker uncached", async () => {
    const cacheControl = header(await headerMap(), "/sw.js", "Cache-Control");
    expect(cacheControl).toContain("no-store");
  });
});

describe("service worker", () => {
  const source = readFileSync(join(root, "public", "sw.js"), "utf8");

  it("never intercepts or caches API traffic", () => {
    expect(source).toContain('url.pathname.startsWith("/api/")');
    expect(source).not.toContain("cache.put(request, response)");
  });

  it("caches only static asset paths", () => {
    expect(source).toContain('url.pathname.startsWith("/_next/static/")');
    expect(source).toContain('url.pathname.startsWith("/icons/")');
    expect(source).not.toMatch(/\/messages/);
    expect(source).not.toMatch(/\/pipeline/);
  });

  it("falls back to the offline shell for navigations", () => {
    expect(source).toContain('const OFFLINE_URL = "/offline"');
  });
});

describe("manifest", () => {
  const manifest = JSON.parse(readFileSync(join(root, "public", "manifest.webmanifest"), "utf8")) as {
    name: string;
    display: string;
    icons: { sizes: string; purpose: string }[];
  };

  it("is installable with required icon sizes", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons.some((i) => i.sizes === "192x192")).toBe(true);
    expect(manifest.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);
  });
});
