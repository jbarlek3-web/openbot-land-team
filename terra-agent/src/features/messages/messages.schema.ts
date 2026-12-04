import { z } from "zod";
import { BODY_MAX, TITLE_MAX, TRANSCRIPT_MAX } from "./messages.types";

const id = z.string().trim().min(1).max(64);

export const sendMessageSchema = z.object({
  threadId: id,
  body: z.string().trim().min(1, "Write a message first.").max(BODY_MAX, `Messages are capped at ${BODY_MAX.toLocaleString()} characters.`),
});

export const createThreadSchema = z.object({
  agentSlug: z.string().trim().min(1).max(80).optional(),
  title: z.string().trim().max(TITLE_MAX).optional(),
  leadId: z.string().trim().max(64).optional(),
  underwritingId: z.string().trim().max(64).optional(),
});

export const voiceNoteSchema = z.object({
  threadId: id,
  transcript: z
    .string()
    .trim()
    .min(1, "The voice transcript is empty.")
    .max(TRANSCRIPT_MAX, `Transcripts are capped at ${TRANSCRIPT_MAX.toLocaleString()} characters.`),
  durationSeconds: z.coerce.number().int().min(0).max(3_600),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type CreateThreadInput = z.infer<typeof createThreadSchema>;
export type VoiceNoteInput = z.infer<typeof voiceNoteSchema>;
