import "server-only";
import { z } from "zod";
import { DomainError } from "@/server/errors";

const envSchema = z.object({
  XAI_API_KEY: z.string().trim().min(1),
  XAI_VOICE_MODEL: z.string().trim().min(1).default("grok-voice-latest"),
  XAI_VOICE: z.string().trim().min(1).default("eve"),
});

export interface VoiceConfig {
  apiKey: string;
  model: string;
  voice: string;
}

/** Reads the xAI settings at request time. The API key never leaves the server. */
export function getVoiceConfig(): VoiceConfig {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new DomainError("Voice is not configured. Add XAI_API_KEY to .env and restart the app.");
  }
  return {
    apiKey: parsed.data.XAI_API_KEY,
    model: parsed.data.XAI_VOICE_MODEL,
    voice: parsed.data.XAI_VOICE,
  };
}
