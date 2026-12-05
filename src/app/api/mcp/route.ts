import { randomUUID } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { isAuthorized, mcpConfigured } from "@/features/mcp/auth";
import { buildMcpServer } from "@/features/mcp/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * One long-lived transport per MCP session. The Streamable HTTP protocol
 * initializes once per session and then reuses that transport, so a fresh
 * transport on every request would leave follow-up calls waiting forever.
 */
interface Session {
  server: McpServer;
  transport: WebStandardStreamableHTTPServerTransport;
  createdAt: number;
}

const SESSION_TTL_MS = 30 * 60_000;
const MAX_SESSIONS = 20;
const sessions = new Map<string, Session>();

function pruneSessions() {
  const cutoff = Date.now() - SESSION_TTL_MS;
  for (const [id, session] of sessions) {
    if (session.createdAt < cutoff) {
      session.transport.close().catch(() => undefined);
      sessions.delete(id);
    }
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldest = [...sessions.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt)[0];
    if (!oldest) break;
    oldest[1].transport.close().catch(() => undefined);
    sessions.delete(oldest[0]);
  }
}

// Coarse per-IP ceiling. The endpoint is single-operator and local, so this
// only exists to stop a runaway client from hammering the database.
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 240;
const hits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt <= now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

function deny(status: number, error: string, extraHeaders: Record<string, string> = {}) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store", ...extraHeaders } });
}

export async function POST(request: Request) {
  if (!mcpConfigured()) {
    return deny(503, "MCP is not configured. Set MCP_API_TOKEN in .env and restart the app.");
  }
  if (!isAuthorized(request.headers.get("authorization"))) {
    return deny(401, "Unauthorized");
  }
  if (rateLimited(clientIp(request))) {
    return deny(429, "Too many requests");
  }

  const sessionId = request.headers.get("mcp-session-id");
  if (sessionId) {
    const session = sessions.get(sessionId);
    if (!session) return deny(404, "Unknown or expired MCP session. Re-initialize.");
    return session.transport.handleRequest(request);
  }

  pruneSessions();
  const server = buildMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
    enableJsonResponse: true,
    onsessioninitialized: (id) => {
      sessions.set(id, { server, transport, createdAt: Date.now() });
    },
  });
  transport.onclose = () => {
    if (transport.sessionId) sessions.delete(transport.sessionId);
  };
  await server.connect(transport);
  return transport.handleRequest(request);
}

export async function GET(request: Request) {
  if (!mcpConfigured()) return deny(503, "MCP is not configured.");
  if (!isAuthorized(request.headers.get("authorization"))) return deny(401, "Unauthorized");
  const sessionId = request.headers.get("mcp-session-id");
  const session = sessionId ? sessions.get(sessionId) : undefined;
  if (!session) return deny(405, "Open a session with POST before subscribing.", { Allow: "POST" });
  return session.transport.handleRequest(request);
}

export async function DELETE(request: Request) {
  if (!isAuthorized(request.headers.get("authorization"))) return deny(401, "Unauthorized");
  const sessionId = request.headers.get("mcp-session-id");
  const session = sessionId ? sessions.get(sessionId) : undefined;
  if (!session) return deny(404, "Unknown or expired MCP session.");
  return session.transport.handleRequest(request);
}
