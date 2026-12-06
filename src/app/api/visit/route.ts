import { NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/rate-limit";
import { startVisitorSession } from "@/features/visitors/visitors.service";
import { VISITOR_COOKIE, VISITOR_SESSION_DAYS, visitFormSchema } from "@/features/visitors/visitors.rules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 5 sign-ins per 10 minutes per client address (per isolate; coarse by design). */
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

function back(request: Request, path: string, status = 303) {
  return NextResponse.redirect(new URL(path, request.url), { status, headers: { "Cache-Control": "no-store" } });
}

function visitError(request: Request, code: string) {
  return back(request, `/visit?error=${encodeURIComponent(code)}`);
}

/**
 * Public sign-in for the showcase. Plain HTML form POST (works without
 * JavaScript). This is deliberately a route handler, not a server action:
 * the proxy lets public paths through without the owner gate, and server
 * actions are reachable from any page, so public paths refuse all of them.
 */
export async function POST(request: Request): Promise<NextResponse> {
  // Same-origin form posts only.
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return visitError(request, "origin");

  const clientKey = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!limiter.check(clientKey).allowed) return visitError(request, "rate");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return visitError(request, "invalid");
  }

  const parsed = visitFormSchema.safeParse({
    email: form.get("email") ?? "",
    consent: form.get("consent") ?? "",
    website: form.get("website") ?? "",
  });
  if (!parsed.success) {
    // A filled honeypot means a bot: answer like success, store nothing.
    if (typeof form.get("website") === "string" && String(form.get("website")).length > 0) return back(request, "/visit");
    const field = parsed.error.issues[0]?.path[0];
    return visitError(request, field === "consent" ? "consent" : "email");
  }

  try {
    const { token } = await startVisitorSession({
      email: parsed.data.email,
      country: request.headers.get("cf-ipcountry"),
      userAgent: request.headers.get("user-agent"),
    });
    const response = back(request, "/showcase");
    response.cookies.set(VISITOR_COOKIE, token, {
      httpOnly: true,
      secure: new URL(request.url).protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: VISITOR_SESSION_DAYS * 86_400,
    });
    return response;
  } catch (error) {
    console.error("Visitor sign-in failed", error);
    return visitError(request, "unavailable");
  }
}
