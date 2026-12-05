import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/**
 * This app is single-operator. Local requests are trusted. Public tunnel
 * traffic only reaches the token-protected MCP endpoint. A real deployment
 * host listed in PUBLIC_UI_HOSTS must also pass operator Basic authentication;
 * without configured credentials it fails closed.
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

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function operatorAuthorized(request: NextRequest): boolean {
  const username = process.env.OPERATOR_USERNAME ?? "";
  const passwordHash = (process.env.OPERATOR_PASSWORD_SHA256 ?? "").trim().toLowerCase();
  if (!username || !/^[a-f0-9]{64}$/.test(passwordHash)) return false;

  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("basic ")) return false;
  let decoded = "";
  try {
    decoded = Buffer.from(header.slice(6).trim(), "base64").toString("utf8");
  } catch {
    return false;
  }
  const separator = decoded.indexOf(":");
  if (separator < 0) return false;
  const suppliedUsername = decoded.slice(0, separator);
  const suppliedPassword = decoded.slice(separator + 1);
  const usernameMatches = timingSafeEqual(sha256(suppliedUsername), sha256(username));
  const passwordMatches = timingSafeEqual(
    sha256(suppliedPassword),
    Buffer.from(passwordHash, "hex"),
  );
  return usernameMatches && passwordMatches;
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
    if (!process.env.OPERATOR_USERNAME || !process.env.OPERATOR_PASSWORD_SHA256) {
      return new NextResponse("Operator authentication is not configured", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
    if (!operatorAuthorized(request)) {
      return new NextResponse("Authentication required", {
        status: 401,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "www-authenticate": 'Basic realm="Shadow Solutions", charset="UTF-8"',
        },
      });
    }
    return NextResponse.next();
  }
  return new NextResponse("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
