import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { openThreadAction, sendMessageAction, sendScriptedReplyAction } from "@/features/messages/messages.actions";
import { getAgentCatalog, getReplySuggestions, getThread, listThreads } from "@/features/messages/messages.service";
import { BODY_MAX, TITLE_MAX, type MessageView } from "@/features/messages/messages.types";
import { readParam, type SearchParams } from "@/lib/action-result";
import { cn, formatDateTime } from "@/lib/utils";
import { Card, Chip, EmptyState, Notice, PageHeader } from "@/components/ui/primitives";
import { Field, SubmitButton, inputClass, selectClass, textareaClass } from "@/components/ui/form";
import { SpeakButton } from "@/components/messages/SpeakButton";
import { VoiceSession } from "@/components/voice/VoiceSession";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages" };

const threadDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

function preview(text: string): string {
  const flat = text.replaceAll("\n", " ").trim();
  return flat.length > 90 ? `${flat.slice(0, 90)}…` : flat;
}

const KIND_LABELS: Record<string, string> = { lead: "Lead thread", deal: "Deal thread", system: "System thread" };

/** Standing agent channels read as the bot; lead/deal channels read as the record. */
function threadLabel(thread: { kind: string; title: string; agent: { number: number; name: string } | null }): string {
  if (thread.kind === "agent" && thread.agent) {
    return `${String(thread.agent.number).padStart(2, "0")} · ${thread.agent.name}`;
  }
  return thread.title;
}

function MessageBubble({ message }: { message: MessageView }) {
  const fromOperator = message.authorType === "user";
  return (
    <div className={cn("max-w-[88%] rounded-lg border px-3.5 py-2.5", fromOperator ? "ml-auto border-forest-800 bg-forest-800 text-paper" : "border-line bg-panel")}>
      <div className={cn("flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider", fromOperator ? "text-paper" : "text-ink-faint")}>
        <span>{message.authorName}</span>
        <span>·</span>
        <span>{formatDateTime(message.createdAt)}</span>
        {message.scripted ? <Chip tone="border-ochre-300 bg-ochre-50 text-ochre-700">Scripted</Chip> : null}
        {message.kind === "voice_note" ? <Chip tone="border-teal-200 bg-teal-50 text-teal-800">Voice note</Chip> : null}
      </div>
      <p className={cn("mt-1.5 whitespace-pre-wrap text-[13px] leading-6", fromOperator ? "text-paper" : "text-ink")}>{message.body}</p>
      {message.transcript ? (
        <p className={cn("mt-1.5 whitespace-pre-wrap rounded-md border px-2.5 py-1.5 text-[12px] leading-5", fromOperator ? "border-forest-700 text-forest-100" : "border-line bg-parchment/40 text-ink-soft")}>
          {message.transcript}
        </p>
      ) : null}
      {!fromOperator ? (
        <div className="mt-1.5">
          <SpeakButton text={message.body} />
        </div>
      ) : null}
    </div>
  );
}

export default async function MessagesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const threadId = readParam(params, "thread");
  const [threads, catalog, selected, suggestions] = await Promise.all([
    listThreads(),
    getAgentCatalog(),
    threadId ? getThread(threadId) : Promise.resolve(null),
    threadId ? getReplySuggestions(threadId) : Promise.resolve([]),
  ]);
  const redirectTo = threadId ? `/messages?thread=${encodeURIComponent(threadId)}` : "/messages";

  return (
    <div>
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error") ?? (threadId && !selected ? "That thread no longer exists." : undefined)} />
      <PageHeader
        eyebrow="Message center"
        title="Messages"
        description="One standing thread per bot, plus threads opened from a lead or deal. Agent replies here are scripted from each bot's playbook and labeled Scripted until a live model is connected. Every send is audit-logged; message bodies are not copied into the audit detail."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Card title="Threads" eyebrow={`${threads.length} open`} bodyClassName="p-0">
            {threads.length === 0 ? (
              <p className="px-4 py-6 text-sm text-ink-faint">No threads yet. Open one with a bot below.</p>
            ) : (
              <ul className="divide-y divide-line">
                {threads.map((thread) => (
                  <li key={thread.id}>
                    <Link
                      href={`/messages?thread=${thread.id}`}
                      className={cn("block px-4 py-3 transition-colors hover:bg-parchment/50", selected?.id === thread.id && "bg-forest-50")}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span title={threadLabel(thread)} className="truncate text-[13px] font-medium text-ink">
                          {threadLabel(thread)}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-ink-faint">{threadDate.format(new Date(thread.updatedAt))}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-ink-faint">
                        {thread.lastMessage ? `${thread.lastMessage.authorName}: ${preview(thread.lastMessage.body)}` : "No messages yet"}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="New thread">
            <form action={openThreadAction} className="space-y-3">
              <input type="hidden" name="redirectTo" value="/messages" />
              <Field label="Bot" htmlFor="agentSlug">
                <select id="agentSlug" name="agentSlug" className={selectClass} defaultValue="" required>
                  <option value="" disabled>
                    Choose a bot
                  </option>
                  {catalog.map((agent) => (
                    <option key={agent.slug} value={agent.slug}>
                      {String(agent.number).padStart(2, "0")} — {agent.name} ({agent.division})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Subject (optional)" htmlFor="threadTitle" hint="One standing thread per bot; opening it again returns the same thread.">
                <input id="threadTitle" name="title" maxLength={TITLE_MAX} className={inputClass} placeholder="e.g. Q1 pipeline review" />
              </Field>
              <SubmitButton>Open thread</SubmitButton>
            </form>
          </Card>
        </div>

        {selected ? (
          <Card
            title={selected.kind === "agent" && selected.agent ? selected.agent.name : selected.title}
            eyebrow={
              selected.kind !== "agent" && selected.agent
                ? `${KIND_LABELS[selected.kind] ?? selected.kind} · Agent ${String(selected.agent.number).padStart(2, "0")} · ${selected.agent.division}`
                : selected.agent
                  ? `Agent ${String(selected.agent.number).padStart(2, "0")} · ${selected.agent.division}`
                  : selected.kind
            }
            action={
              <div className="flex items-center gap-2">
                <Chip tone="border-ochre-300 bg-ochre-50 text-ochre-700">Scripted playbook channel</Chip>
                {selected.agentSlug ? (
                  <Link href={`/agents/${selected.agentSlug}`} className="text-[11px] text-forest-700 underline decoration-forest-300">
                    Playbook
                  </Link>
                ) : null}
              </div>
            }
          >
            <div className="max-h-[52vh] space-y-3 overflow-y-auto pr-1">
              {selected.messages.length === 0 ? (
                <p className="text-sm text-ink-faint">No messages yet. Say what you need from this bot.</p>
              ) : (
                selected.messages.map((message) => <MessageBubble key={message.id} message={message} />)
              )}
            </div>

            <details className="mt-4">
              <summary className="cursor-pointer text-[12px] font-medium text-ink-soft">Grok voice session (push-to-talk)</summary>
              <VoiceSession threadId={selected.id} />
            </details>

            {suggestions.length > 0 ? (
              <details className="mt-4 rounded-md border border-line bg-parchment/40 px-3 py-2">
                <summary className="cursor-pointer text-[12px] font-medium text-ink-soft">
                  Scripted playbook replies ({suggestions.length}) — sent as this bot, labeled Scripted
                </summary>
                <div className="mt-2 space-y-2">
                  {suggestions.map((reply) => (
                    <form key={reply.slice(0, 40)} action={sendScriptedReplyAction} className="flex items-start gap-2">
                      <input type="hidden" name="threadId" value={selected.id} />
                      <input type="hidden" name="redirectTo" value={redirectTo} />
                      <input type="hidden" name="body" value={reply} />
                      <p className="flex-1 text-[11px] leading-5 text-ink-faint">{preview(reply)}</p>
                      <SubmitButton variant="secondary" className="shrink-0 !px-2.5 !py-1 text-[11px]">
                        Post
                      </SubmitButton>
                    </form>
                  ))}
                </div>
              </details>
            ) : null}

            <form action={sendMessageAction} className="mt-4 space-y-2 border-t border-line pt-4">
              <input type="hidden" name="threadId" value={selected.id} />
              <input type="hidden" name="redirectTo" value={redirectTo} />
              <label className="eyebrow" htmlFor="body">
                Message as J. Barlek
              </label>
              <textarea
                id="body"
                name="body"
                required
                maxLength={BODY_MAX}
                rows={3}
                className={textareaClass}
                placeholder="Ask the bot for a task, a status, or a plan. It cannot contact anyone, set prices or spend without your approval."
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-ink-faint">Plain text only · capped at {BODY_MAX.toLocaleString()} characters</span>
                <SubmitButton>
                  <MessageSquare className="size-3.5" /> Send
                </SubmitButton>
              </div>
            </form>
          </Card>
        ) : (
          <Card title="Conversation">
            <EmptyState
              title="Pick a thread"
              description="Choose a bot thread on the left, or open a new one. Each bot has its own channel seeded with its playbook; the Scripted replies panel lets you post its standard positions for review."
            />
          </Card>
        )}
      </div>
    </div>
  );
}
