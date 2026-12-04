import "server-only";
import { z } from "zod";
import { DomainError } from "@/server/errors";
import { getVoiceConfig, type VoiceConfig } from "./voice.config";

export const TOKEN_TTL_SECONDS = 300;
const XAI_TOKEN_URL = "https://api.x.ai/v1/realtime/client_secrets";

// Only the fields the browser needs are read; the account key is never echoed.
const tokenResponseSchema = z.object({
  value: z.string().min(1),
  expires_at: z.union([z.number(), z.string()]).optional(),
});

export interface RealtimeToken {
  token: string;
  expiresAt: string | null;
  model: string;
  voice: string;
}

export type FetchLike = typeof fetch;

export async function createRealtimeToken(
  config: VoiceConfig = getVoiceConfig(),
  fetchImpl: FetchLike = fetch,
): Promise<RealtimeToken> {
  let response: Response;
  try {
    response = await fetchImpl(XAI_TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expires_after: { seconds: TOKEN_TTL_SECONDS } }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new DomainError("Could not reach the xAI realtime service. Check the connection and try again.");
  }

  if (!response.ok) {
    // Upstream detail is logged by the route, not shown to the browser.
    throw new DomainError(`xAI rejected the voice token request (HTTP ${response.status}).`);
  }

  const parsed = tokenResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new DomainError("xAI returned an unexpected voice token response.");

  return {
    token: parsed.data.value,
    expiresAt: parsed.data.expires_at === undefined ? null : String(parsed.data.expires_at),
    model: config.model,
    voice: config.voice,
  };
}
