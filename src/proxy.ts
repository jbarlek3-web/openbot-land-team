import { NextResponse, type NextRequest } from "next/server";

/**
 * Public quick tunnels (Cloudflare, ngrok) expose this app to the internet.
 * The app is single-user and has no login, so through a tunnel only the
 * token-protected MCP endpoint may be reached. Every other path answers 404.
 * Local requests (localhost, LAN) are untouched.
 */
const TUNNEL_HOST_SUFFIXES = [".trycloudflare.com"];

function hostFrom(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-host");
  const raw = forwarded ?? request.headers.get("host") ?? "";
  return (raw.toLowerCase().split(":")[0] ?? "").trim();
}

function isTunnelHost(host: string): boolean {
  return TUNNEL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export function proxy(request: NextRequest) {
  const host = hostFrom(request);
  if (!isTunnelHost(host) || request.nextUrl.pathname === "/api/mcp") {
    return NextResponse.next();
  }
  return new NextResponse("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
