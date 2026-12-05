import { afterEach, describe, expect, it } from "vitest";
import { isAuthorized, mcpConfigured } from "./auth";

const original = process.env.MCP_API_TOKEN;

afterEach(() => {
  if (original === undefined) delete process.env.MCP_API_TOKEN;
  else process.env.MCP_API_TOKEN = original;
});

describe("MCP bearer auth", () => {
  it("fails closed when no token is configured", () => {
    delete process.env.MCP_API_TOKEN;
    expect(mcpConfigured()).toBe(false);
    expect(isAuthorized("Bearer anything")).toBe(false);
  });

  it("rejects missing, malformed and wrong tokens", () => {
    process.env.MCP_API_TOKEN = "correct-token";
    expect(isAuthorized(null)).toBe(false);
    expect(isAuthorized("")).toBe(false);
    expect(isAuthorized("correct-token")).toBe(false);
    expect(isAuthorized("Basic correct-token")).toBe(false);
    expect(isAuthorized("Bearer wrong-token")).toBe(false);
    expect(isAuthorized("Bearer correct-token-extra")).toBe(false);
  });

  it("accepts the exact token with any Bearer casing", () => {
    process.env.MCP_API_TOKEN = "correct-token";
    expect(mcpConfigured()).toBe(true);
    expect(isAuthorized("Bearer correct-token")).toBe(true);
    expect(isAuthorized("bearer correct-token")).toBe(true);
  });
});
