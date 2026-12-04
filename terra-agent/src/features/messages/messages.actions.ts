"use server";

import { revalidatePath } from "next/cache";
import type { ZodType } from "zod";
import { backWithError, backWithOk, safeRedirectPath } from "@/lib/action-result";
import { createRateLimiter } from "@/lib/rate-limit";
import { readString } from "@/lib/utils";
import { DomainError } from "@/server/errors";
import {
  createThreadSchema,
  sendMessageSchema,
  voiceNoteSchema,
  type CreateThreadInput,
  type SendMessageInput,
  type VoiceNoteInput,
} from "./messages.schema";
import { openThread, saveVoiceNote, sendMessage, sendScriptedReply } from "./messages.service";

/** 60 sends per minute per thread, per the build report's control catalog. */
const sendLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DomainError(result.error.issues[0]?.message ?? "That input is not valid.");
  return result.data;
}

function requireRate(threadId: string): void {
  const result = sendLimiter.check(threadId);
  if (!result.allowed) {
    const seconds = Math.ceil(result.retryAfterMs / 1000);
    throw new DomainError(`Slow down — that thread allows 60 messages a minute. Try again in ${seconds}s.`);
  }
}

function threadPath(threadId: string): string {
  return `/messages?thread=${encodeURIComponent(threadId)}`;
}

export async function sendMessageAction(formData: FormData): Promise<void> {
  const threadId = readString(formData.get("threadId")) ?? "";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), "/messages");
  try {
    requireRate(threadId);
    const input = parse<SendMessageInput>(sendMessageSchema, {
      threadId,
      body: readString(formData.get("body")) ?? "",
    });
    await sendMessage(input);
  } catch (error) {
    backWithError(redirectTo, error);
  }
  revalidatePath("/messages");
  backWithOk(threadPath(threadId), "Message recorded in the thread and the audit log.");
}

export async function sendScriptedReplyAction(formData: FormData): Promise<void> {
  const threadId = readString(formData.get("threadId")) ?? "";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), "/messages");
  try {
    requireRate(threadId);
    const input = parse<SendMessageInput>(sendMessageSchema, {
      threadId,
      body: readString(formData.get("body")) ?? "",
    });
    await sendScriptedReply(input);
  } catch (error) {
    backWithError(redirectTo, error);
  }
  revalidatePath("/messages");
  backWithOk(threadPath(threadId), "Scripted playbook reply posted and labeled.");
}

export async function openThreadAction(formData: FormData): Promise<void> {
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), "/messages");
  let threadId = "";
  try {
    const input = parse<CreateThreadInput>(createThreadSchema, {
      agentSlug: readString(formData.get("agentSlug")) || undefined,
      title: readString(formData.get("title")) || undefined,
      leadId: readString(formData.get("leadId")) || undefined,
      underwritingId: readString(formData.get("underwritingId")) || undefined,
    });
    if (!input.agentSlug && !input.leadId && !input.underwritingId) {
      throw new DomainError("Pick an agent to open a thread.");
    }
    const result = await openThread(input);
    threadId = result.threadId;
  } catch (error) {
    backWithError(redirectTo, error);
  }
  revalidatePath("/messages");
  backWithOk(threadPath(threadId), "Thread ready.");
}

export async function saveVoiceNoteAction(formData: FormData): Promise<void> {
  const threadId = readString(formData.get("threadId")) ?? "";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), "/messages");
  try {
    requireRate(threadId);
    const input = parse<VoiceNoteInput>(voiceNoteSchema, {
      threadId,
      transcript: readString(formData.get("transcript")) ?? "",
      durationSeconds: readString(formData.get("durationSeconds")) ?? "0",
    });
    await saveVoiceNote(input);
  } catch (error) {
    backWithError(redirectTo, error);
  }
  revalidatePath("/messages");
  backWithOk(threadPath(threadId), "Voice transcript saved as a voice note.");
}
