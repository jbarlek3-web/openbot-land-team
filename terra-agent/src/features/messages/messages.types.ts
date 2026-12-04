export const THREAD_KINDS = ["agent", "lead", "deal", "system"] as const;
export type ThreadKind = (typeof THREAD_KINDS)[number];

export const AUTHOR_TYPES = ["user", "agent", "system"] as const;
export type AuthorType = (typeof AUTHOR_TYPES)[number];

export const MESSAGE_KINDS = ["text", "voice_note"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const BODY_MAX = 20_000;
export const TITLE_MAX = 200;
export const TRANSCRIPT_MAX = 200_000;

export interface AgentSummary {
  slug: string;
  number: number;
  name: string;
  division: string;
}

export interface MessageView {
  id: string;
  authorType: AuthorType;
  authorName: string;
  kind: MessageKind;
  body: string;
  transcript: string | null;
  scripted: boolean;
  createdAt: Date;
}

export interface ThreadSummary {
  id: string;
  kind: ThreadKind;
  title: string;
  agentSlug: string | null;
  agent: AgentSummary | null;
  lastMessage: { body: string; authorName: string; createdAt: Date } | null;
  updatedAt: Date;
}

export interface ThreadDetail extends ThreadSummary {
  messages: MessageView[];
}
