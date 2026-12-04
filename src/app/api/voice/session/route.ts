import { NextResponse } from "next/server";
import { createRateLimiter } from "@/lib/rate-limit";
import { createRealtimeToken } from "@/features/voice/voice.service";
import { DomainError } from "@/server/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 10 token mints per minute; the client also enforces the 300 s token TTL. */
const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

export async function POST(request: Request): Promise<NextResponse> {
  const key = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rate = limiter.check(key);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many voice sessions. Try again in ${Math.ceil(rate.retryAfterMs / 1000)}s.` },
      { status: 429 },
    );
  }

  try {
    const token = await createRealtimeToken();
    return NextResponse.json(token, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Voice session could not start.";
    const status = error instanceof DomainError && message.includes("not configured") ? 503 : 502;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
