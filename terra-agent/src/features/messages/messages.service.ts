import type { Agent, Message, Thread } from "@prisma/client";
import { db } from "@/server/db";
import { DomainError } from "@/server/errors";
import { logActivity } from "@/server/audit";
import type { CreateThreadInput, SendMessageInput, VoiceNoteInput } from "./messages.schema";
import { scriptedReplies, welcomeMessage } from "./replies";
import {
  AUTHOR_TYPES,
  MESSAGE_KINDS,
  type AgentSummary,
  type AuthorType,
  type MessageKind,
  type MessageView,
  type ThreadDetail,
  type ThreadKind,
  type ThreadSummary,
} from "./messages.types";

const OPERATOR = "J. Barlek";

type ThreadWithAgent = Thread & {
  agent: Pick<Agent, "slug" | "number" | "name" | "division"> | null;
  messages: Pick<Message, "body" | "authorName" | "createdAt">[];
};

const agentSelect = { select: { slug: true, number: true, name: true, division: true } } as const;

function toAgentSummary(agent: ThreadWithAgent["agent"]): AgentSummary | null {
  return agent ? { slug: agent.slug, number: agent.number, name: agent.name, division: agent.division } : null;
}

function toThreadSummary(thread: ThreadWithAgent): ThreadSummary {
  const last = thread.messages[0] ?? null;
  return {
    id: thread.id,
    kind: thread.kind as ThreadKind,
    title: thread.title,
    agentSlug: thread.agentSlug,
    agent: toAgentSummary(thread.agent),
    lastMessage: last ? { body: last.body, authorName: last.authorName, createdAt: last.createdAt } : null,
    updatedAt: thread.updatedAt,
  };
}

function toMessageView(message: Message): MessageView {
  const authorType = (AUTHOR_TYPES as readonly string[]).includes(message.authorType)
    ? (message.authorType as AuthorType)
    : "system";
  const kind = (MESSAGE_KINDS as readonly string[]).includes(message.kind) ? (message.kind as MessageKind) : "text";
  return {
    id: message.id,
    authorType,
    authorName: message.authorName,
    kind,
    body: message.body,
    transcript: message.transcript,
    scripted: message.scripted,
    createdAt: message.createdAt,
  };
}

export async function listThreads(): Promise<ThreadSummary[]> {
  const rows = await db.thread.findMany({
    orderBy: { updatedAt: "desc" },
    include: { agent: agentSelect, messages: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  return rows.map(toThreadSummary);
}

export async function getThread(threadId: string): Promise<ThreadDetail | null> {
  const thread = await db.thread.findUnique({
    where: { id: threadId },
    include: { agent: agentSelect, messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!thread) return null;
  return { ...toThreadSummary(thread), messages: thread.messages.map(toMessageView) };
}

export async function getAgentCatalog(): Promise<AgentSummary[]> {
  const agents = await db.agent.findMany({
    orderBy: { number: "asc" },
    select: { slug: true, number: true, name: true, division: true },
  });
  return agents;
}

/** The three playbook-derived replies offered in an agent thread. */
export async function getReplySuggestions(threadId: string): Promise<string[]> {
  const thread = await db.thread.findUnique({
    where: { id: threadId },
    select: { agent: { select: { name: true, mission: true, primaryOutput: true, playbookMd: true } } },
  });
  return thread?.agent ? scriptedReplies(thread.agent) : [];
}

function threadKindFor(input: CreateThreadInput): ThreadKind {
  if (input.leadId) return "lead";
  if (input.underwritingId) return "deal";
  return "agent";
}

/** Lead threads default to Agent 03; deal threads default to Agent 06 (post-contract feasibility). */
const DEFAULT_LEAD_AGENT = "land-acquisition-manager";
const DEFAULT_DEAL_AGENT = "feasibility-manager";

type ThreadSubject = { title: string; agentSlug: string | null };

async function resolveSubject(input: CreateThreadInput): Promise<ThreadSubject | null> {
  if (input.leadId) {
    const lead = await db.lead.findUnique({
      where: { id: input.leadId },
      select: { leadId: true, parcel: { select: { parcelKey: true } } },
    });
    if (!lead) throw new DomainError("That lead is not in the pipeline.");
    return { title: `Lead ${lead.leadId} · ${lead.parcel.parcelKey}`, agentSlug: DEFAULT_LEAD_AGENT };
  }
  if (input.underwritingId) {
    const packet = await db.underwriting.findUnique({
      where: { id: input.underwritingId },
      select: { uwId: true, parcel: { select: { parcelKey: true } } },
    });
    if (!packet) throw new DomainError("That underwriting packet is not in the record.");
    return { title: `Deal ${packet.uwId} · ${packet.parcel.parcelKey}`, agentSlug: DEFAULT_DEAL_AGENT };
  }
  return null;
}

/**
 * Opens a thread, or returns the existing one when an agent thread already exists
 * for that bot or the lead/deal already has its standing thread. Subject threads
 * get a default owner bot so playbook replies stay available.
 */
export async function openThread(input: CreateThreadInput): Promise<{ threadId: string; created: boolean }> {
  const subject = await resolveSubject(input);
  const requestedSlug = input.agentSlug ?? subject?.agentSlug ?? null;
  const agent = requestedSlug
    ? await db.agent.findUnique({ where: { slug: requestedSlug }, select: { slug: true, name: true } })
    : null;
  if (input.agentSlug && !agent) throw new DomainError("That agent is not in the 22-agent catalog.");

  if (input.leadId) {
    const existing = await db.thread.findFirst({ where: { leadId: input.leadId, kind: "lead" }, select: { id: true } });
    if (existing) return { threadId: existing.id, created: false };
  }
  if (input.underwritingId) {
    const existing = await db.thread.findFirst({
      where: { underwritingId: input.underwritingId, kind: "deal" },
      select: { id: true },
    });
    if (existing) return { threadId: existing.id, created: false };
  }
  if (agent && !subject) {
    const existing = await db.thread.findFirst({ where: { agentSlug: agent.slug, kind: "agent" }, select: { id: true } });
    if (existing) return { threadId: existing.id, created: false };
  }

  const title = input.title?.trim() || subject?.title || agent?.name || "Untitled thread";
  const thread = await db.thread.create({
    data: {
      kind: threadKindFor(input),
      title,
      agentSlug: agent?.slug ?? null,
      leadId: input.leadId ?? null,
      underwritingId: input.underwritingId ?? null,
    },
    select: { id: true },
  });
  await logActivity({
    actor: OPERATOR,
    action: "thread.created",
    entityType: "Thread",
    entityId: thread.id,
    summary: `Opened thread "${title}".`,
    detail: { kind: threadKindFor(input), agentSlug: agent?.slug ?? null },
  });
  return { threadId: thread.id, created: true };
}

async function appendMessage(input: {
  threadId: string;
  authorType: AuthorType;
  authorName: string;
  kind: MessageKind;
  body: string;
  transcript?: string | null;
  scripted?: boolean;
  action: string;
}): Promise<void> {
  const thread = await db.thread.findUnique({ where: { id: input.threadId }, select: { id: true, title: true } });
  if (!thread) throw new DomainError("That thread no longer exists.");
  const message = await db.message.create({
    data: {
      threadId: thread.id,
      authorType: input.authorType,
      authorName: input.authorName,
      kind: input.kind,
      body: input.body,
      transcript: input.transcript ?? null,
      scripted: input.scripted ?? false,
    },
    select: { id: true },
  });
  await db.thread.update({ where: { id: thread.id }, data: { updatedAt: new Date() } });
  await logActivity({
    actor: OPERATOR,
    action: input.action,
    entityType: "Thread",
    entityId: thread.id,
    summary: `${input.authorName} posted a ${input.kind === "voice_note" ? "voice note" : "message"} (${input.body.length} chars).`,
    // Message bodies can contain owner PII; the audit log stores metadata only.
    detail: { messageId: message.id, kind: input.kind, scripted: input.scripted ?? false, chars: input.body.length },
  });
}

export async function sendMessage(input: SendMessageInput): Promise<void> {
  await appendMessage({
    threadId: input.threadId,
    authorType: "user",
    authorName: OPERATOR,
    kind: "text",
    body: input.body,
    action: "message.sent",
  });
}

/** Posts one of the thread agent's scripted playbook replies, clearly flagged as scripted. */
export async function sendScriptedReply(input: SendMessageInput): Promise<void> {
  const thread = await db.thread.findUnique({
    where: { id: input.threadId },
    select: { id: true, agentSlug: true, agent: { select: { name: true } } },
  });
  if (!thread) throw new DomainError("That thread no longer exists.");
  if (!thread.agent) throw new DomainError("Scripted replies only exist on agent threads.");

  await appendMessage({
    threadId: thread.id,
    authorType: "agent",
    authorName: thread.agent.name,
    kind: "text",
    body: input.body,
    scripted: true,
    action: "message.scripted_sent",
  });
}

/** Adds the scripted welcome message to a freshly seeded agent thread. */
export async function ensureAgentWelcome(threadId: string): Promise<void> {
  const existing = await db.message.count({ where: { threadId } });
  if (existing > 0) return;
  const thread = await db.thread.findUnique({
    where: { id: threadId },
    select: { agent: { select: { name: true, mission: true } } },
  });
  if (!thread?.agent) return;
  await db.message.create({
    data: {
      threadId,
      authorType: "agent",
      authorName: thread.agent.name,
      kind: "text",
      body: welcomeMessage(thread.agent),
      scripted: true,
    },
  });
}

/** Stores a Grok Voice session transcript as a voice note. Audio is never persisted. */
export async function saveVoiceNote(input: VoiceNoteInput): Promise<void> {
  await appendMessage({
    threadId: input.threadId,
    authorType: "system",
    authorName: "Grok Voice",
    kind: "voice_note",
    body: `Grok Voice session (${input.durationSeconds}s).`,
    transcript: input.transcript,
    action: "message.voice_note_saved",
  });
}
