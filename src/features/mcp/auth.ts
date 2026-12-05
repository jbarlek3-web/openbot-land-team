import { timingSafeEqual } from "node:crypto";

/** MCP is opt-in: without a configured token the endpoint stays closed. */
export function mcpConfigured(): boolean {
  return Boolean(process.env.MCP_API_TOKEN?.trim());
}

/**
 * Constant-time bearer check. A missing token, a missing header or a length
 * mismatch all fail closed so the route never leaks whether a token is close.
 */
export function isAuthorized(authorization: string | null | undefined): boolean {
  const expected = process.env.MCP_API_TOKEN?.trim();
  if (!expected) return false;
  if (!authorization) return false;
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  if (!match) return false;
  const provided = Buffer.from(match[1] ?? "", "utf8");
  const secret = Buffer.from(expected, "utf8");
  if (provided.length !== secret.length) return false;
  return timingSafeEqual(provided, secret);
}
