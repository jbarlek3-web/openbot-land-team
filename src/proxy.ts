import { NextResponse, type NextRequest } from "next/server";

/**
 * This app is single-user and has no login. Any request that does not come
 * from this machine or the local network is treated as public traffic: only
 * the token-protected MCP endpoint is served, everything else answers 404.
 * That holds for any tunnel provider (Cloudflare, localhost.run, pinggy),
 * not just one hostname suffix.
 *
 * PUBLIC_UI_HOSTS (comma-separated) can allow a real deployment host later,
 * once the app has authentication of its own.
 */
const LOCAL_HOST =
  /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|::1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

function hostFrom(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-host");
  const raw = (forwarded ?? request.headers.get("host") ?? "").trim().toLowerCase();
  if (raw.startsWith("[")) {
    const end = raw.indexOf("]");
    return end === -1 ? raw : raw.slice(0, end + 1);
  }
  return raw.replace(/:\d+$/, "");
}

export function isLocalHost(host: string): boolean {
  return LOCAL_HOST.test(host);
}

export function proxy(request: NextRequest) {
  const host = hostFrom(request);
  if (isLocalHost(host) || request.nextUrl.pathname === "/api/mcp") {
    return NextResponse.next();
  }
  const allowedHosts = (process.env.PUBLIC_UI_HOSTS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowedHosts.includes(host)) {
    return NextResponse.next();
  }
  return new NextResponse("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
