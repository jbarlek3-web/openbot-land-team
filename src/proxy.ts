import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath, VISIT_ENDPOINT } from "@/features/visitors/visitors.rules";

/**
 * This app is single-operator. Local requests are trusted. Public tunnel
 * traffic only reaches the token-protected MCP endpoint. A real deployment
 * host listed in PUBLIC_UI_HOSTS must pass either:
 *   - Cloudflare Access email login: a Cf-Access-Jwt-Assertion whose RS256
 *     signature verifies against the Access team JWKS, with matching issuer,
 *     audience (ACCESS_AUD) and an email in ACCESS_ALLOWED_EMAILS; or
 *   - operator Basic authentication (OPERATOR_USERNAME /
 *     OPERATOR_PASSWORD_SHA256).
 * With neither configured it fails closed. Access headers alone are never
 * trusted without JWT verification, so they cannot be spoofed by a client
 * reaching the Worker directly.
 */
const LOCAL_HOST =
  /^(localhost|127(?:\.\d{1,3}){3}|\[::1\]|::1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/;

function normalizeHost(value: string | null | undefined): string {
  // A forwarded header may carry a comma-separated chain; the first hop is the client-facing host.
  const raw = (value ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (raw.startsWith("[")) {
    const end = raw.indexOf("]");
    return end === -1 ? raw : raw.slice(0, end + 1);
  }
  return raw.replace(/:\d+$/, "");
}

/**
 * The host a request is judged by.
 *
 * X-Forwarded-Host is client-controlled. It is only honoured when the direct
 * Host is itself local, which is the shape of a local tunnel (cloudflared /
 * localhost.run) forwarding to the dev server. A request that reached a public
 * host directly can never talk its way into local trust by sending
 * `X-Forwarded-Host: localhost`.
 */
export function effectiveHost(request: NextRequest): string {
  const direct = normalizeHost(request.headers.get("host"));
  const forwarded = normalizeHost(request.headers.get("x-forwarded-host"));
  if (forwarded && isLocalHost(direct)) return forwarded;
  return direct;
}

/**
 * Deployed Workers set DISABLE_LOCAL_TRUST=1 (wrangler.jsonc). There is no
 * legitimate local caller in production, so loopback/private hosts get no
 * bypass there even if a future routing change lets one through.
 */
function localTrustEnabled(): boolean {
  return (process.env.DISABLE_LOCAL_TRUST ?? "").trim() !== "1";
}

export function isLocalHost(host: string): boolean {
  return LOCAL_HOST.test(host);
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

function basicConfigured(): boolean {
  return Boolean(
    process.env.OPERATOR_USERNAME &&
      /^[a-f0-9]{64}$/.test((process.env.OPERATOR_PASSWORD_SHA256 ?? "").trim().toLowerCase()),
  );
}

function operatorAuthorized(request: NextRequest): boolean {
  if (!basicConfigured()) return false;
  const username = process.env.OPERATOR_USERNAME ?? "";
  const passwordHash = (process.env.OPERATOR_PASSWORD_SHA256 ?? "").trim().toLowerCase();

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

// --- Cloudflare Access (email one-time code) -------------------------------

function accessConfig(): { teamDomain: string; aud: string; emails: string[] } | null {
  const teamDomain = (process.env.ACCESS_TEAM_DOMAIN ?? "").trim().toLowerCase();
  const aud = (process.env.ACCESS_AUD ?? "").trim();
  const emails = (process.env.ACCESS_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(teamDomain) || !aud || emails.length === 0) {
    return null;
  }
  return { teamDomain, aud, emails };
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return new Uint8Array(Buffer.from(padded, "base64"));
}

interface AccessJwk {
  kid?: string;
  kty?: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

let jwksCache: { teamDomain: string; keys: AccessJwk[]; fetchedAt: number } | null = null;

async function accessKeys(teamDomain: string): Promise<AccessJwk[]> {
  if (jwksCache && jwksCache.teamDomain === teamDomain && Date.now() - jwksCache.fetchedAt < 3_600_000) {
    return jwksCache.keys;
  }
  const response = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error(`Access certs fetch failed: ${response.status}`);
  const body = (await response.json()) as { keys?: AccessJwk[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  jwksCache = { teamDomain, keys, fetchedAt: Date.now() };
  return keys;
}

export async function accessAuthorized(request: NextRequest): Promise<boolean> {
  const config = accessConfig();
  if (!config) return false;
  const token = request.headers.get("cf-access-jwt-assertion") ?? "";
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0] ?? ""))) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== "RS256" || !header.kid) return false;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1] ?? ""))) as {
      iss?: string;
      aud?: string | string[];
      email?: string;
      exp?: number;
      nbf?: number;
    };
    const now = Math.floor(Date.now() / 1000);
    if (payload.iss !== `https://${config.teamDomain}`) return false;
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!audiences.includes(config.aud)) return false;
    if (!payload.exp || payload.exp <= now) return false;
    if (payload.nbf && payload.nbf > now + 60) return false;
    const email = (payload.email ?? "").trim().toLowerCase();
    if (!config.emails.includes(email)) return false;
    const headerEmail = (request.headers.get("cf-access-authenticated-user-email") ?? "")
      .trim()
      .toLowerCase();
    if (headerEmail && headerEmail !== email) return false;

    const keys = await accessKeys(config.teamDomain);
    const jwk = keys.find((key) => key.kid === header.kid && key.kty === "RSA");
    if (!jwk || !jwk.n || !jwk.e) return false;
    const cryptoKey = await crypto.subtle.importKey(
      "jwk",
      { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      cryptoKey,
      base64UrlDecode(parts[2] ?? "") as BufferSource,
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`) as BufferSource,
    );
  } catch {
    return false;
  }
}

/**
 * Public visitor paths (/visit, /showcase, /api/visit and their static
 * assets) skip the owner gate, but only for page loads plus the one visit
 * form POST. Next.js server actions can be invoked through ANY page, so a
 * request carrying a Next-Action header on a public path is refused —
 * otherwise a public page would expose every owner action.
 */
function publicPathResponse(request: NextRequest): NextResponse {
  if (request.headers.has("next-action")) {
    return new NextResponse("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const method = request.method.toUpperCase();
  const { pathname } = request.nextUrl;
  if (method === "GET" || method === "HEAD") return NextResponse.next();
  if (method === "POST" && pathname === VISIT_ENDPOINT) return NextResponse.next();
  return new NextResponse("Method not allowed", {
    status: 405,
    headers: { "content-type": "text/plain; charset=utf-8", allow: pathname === VISIT_ENDPOINT ? "POST" : "GET, HEAD" },
  });
}

export async function proxy(request: NextRequest) {
  if (isPublicPath(request.nextUrl.pathname)) return publicPathResponse(request);
  const host = effectiveHost(request);
  if ((localTrustEnabled() && isLocalHost(host)) || request.nextUrl.pathname === "/api/mcp") {
    return NextResponse.next();
  }
  const allowedHosts = (process.env.PUBLIC_UI_HOSTS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowedHosts.includes(host)) {
    if (!basicConfigured() && !accessConfig()) {
      return new NextResponse("Operator authentication is not configured", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
    if (operatorAuthorized(request) || (await accessAuthorized(request))) {
      return NextResponse.next();
    }
    return new NextResponse("Authentication required", {
      status: 401,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        ...(basicConfigured()
          ? { "www-authenticate": 'Basic realm="Shadow Solutions", charset="UTF-8"' }
          : {}),
      },
    });
  }
  return new NextResponse("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
