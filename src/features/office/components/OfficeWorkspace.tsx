"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { OFFICE_GREETING_AUDIO, type OfficeActivityItem, type OfficeAgent } from "@/features/office/office.config";
import { OFFICE_STATUS_STYLE, OFFICE_STATUSES, type OfficeStatus } from "@/features/office/office.status";
import { OfficeScene } from "./OfficeScene";

interface OfficeWorkspaceProps {
  agents: OfficeAgent[];
  activity: OfficeActivityItem[];
  initialSelected: number | null;
}

function StatusDot({ status }: { status: OfficeStatus }) {
  return <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ backgroundColor: OFFICE_STATUS_STYLE[status].css }} />;
}

const timeFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * The office page: live 3D scene, the 22-agent roster with live status, and
 * the recent activity feed. Selecting anywhere selects everywhere, and the
 * selection is mirrored to ?agent=<slug> so it can be shared or bookmarked.
 * Nothing here sends messages or changes data.
 */
export function OfficeWorkspace({ agents, activity, initialSelected }: OfficeWorkspaceProps) {
  const [selected, setSelected] = useState<number | null>(initialSelected);
  const [query, setQuery] = useState("");
  const [paused, setPaused] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Respect reduced-motion: start paused (the operator can still resume).
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  }, []);

  const byNumber = useMemo(() => new Map(agents.map((agent) => [agent.number, agent])), [agents]);
  const statuses = useMemo(
    () => Object.fromEntries(agents.map((agent) => [agent.number, agent.status])) as Record<number, OfficeStatus>,
    [agents],
  );
  const counts = useMemo(() => {
    const result = Object.fromEntries(OFFICE_STATUSES.map((status) => [status, 0])) as Record<OfficeStatus, number>;
    for (const agent of agents) result[agent.status] += 1;
    return result;
  }, [agents]);
  const current = selected ? byNumber.get(selected) : undefined;

  // Mirror the selection into the URL without a server round trip.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (current) url.searchParams.set("agent", current.slug);
    else url.searchParams.delete("agent");
    window.history.replaceState(null, "", url);
  }, [current]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (agent) => agent.name.toLowerCase().includes(q) || agent.division.toLowerCase().includes(q) || String(agent.number) === q,
    );
  }, [agents, query]);

  const handleSelect = useCallback((agentNumber: number | null) => setSelected(agentNumber), []);

  const onRosterKey = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (filtered.length === 0) return;
    const index = filtered.findIndex((agent) => agent.number === selected);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = filtered[(index + step + filtered.length) % filtered.length] ?? filtered[0];
    if (!next) return;
    setSelected(next.number);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-agent="${next.number}"]`)?.focus();
  };

  const playGreeting = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(() => undefined);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="h-[62vh] min-h-[360px] lg:h-[72vh]">
          <OfficeScene selected={selected} onSelect={handleSelect} paused={paused} statuses={statuses} />
        </div>

        <aside className="flex min-h-0 flex-col gap-3 lg:h-[72vh]">
          <div className="card p-4" aria-live="polite">
            {current ? (
              <div>
                <div className="eyebrow">Agent {current.number}</div>
                <div className="mt-1 font-display text-lg leading-tight text-ink">{current.name}</div>
                <div className="mt-1 text-xs text-ink-soft">{current.division}</div>
                <div className="mt-2 flex items-center gap-2 text-xs text-ink">
                  <StatusDot status={current.status} />
                  {OFFICE_STATUS_STYLE[current.status].label}
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-2 font-mono text-[11px] text-ink-faint">
                  <div>
                    <dt>Queue</dt>
                    <dd className="text-ink">{current.queueCount}</dd>
                  </div>
                  <div>
                    <dt>Tasks</dt>
                    <dd className="text-ink">
                      {current.openTasks + current.blockedTasks}
                      {current.blockedTasks ? ` (${current.blockedTasks} blocked)` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt>Approvals</dt>
                    <dd className="text-ink">{current.pendingApprovals}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/agents/${current.slug}`} className="rounded-md bg-forest-800 px-3 py-1.5 text-xs text-paper hover:bg-forest-700">
                    Open agent
                  </Link>
                  {current.pendingApprovals ? (
                    <Link href="/approvals" className="rounded-md border border-ochre-300 px-3 py-1.5 text-xs text-ochre-700 hover:bg-panel">
                      Review approvals
                    </Link>
                  ) : null}
                  <button type="button" className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-soft hover:bg-panel" onClick={() => setSelected(null)}>
                    Clear
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-soft">Tap a robot in the office or pick one from the roster.</p>
            )}
          </div>

          <div className="flex gap-2">
            <button type="button" className="flex-1 rounded-md border border-line px-3 py-1.5 text-xs text-ink-soft hover:bg-panel" onClick={playGreeting}>
              Welcome · Agent 22
            </button>
            <button
              type="button"
              className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-soft hover:bg-panel"
              aria-pressed={paused}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? "Resume" : "Pause"}
            </button>
            {/* No autoplay: browsers block it, and the operator chooses when to hear it. */}
            <audio ref={audioRef} src={OFFICE_GREETING_AUDIO} preload="none" />
          </div>

          <div className="card flex min-h-0 flex-1 flex-col p-3">
            <label className="sr-only" htmlFor="office-roster-search">
              Search agents
            </label>
            <input
              id="office-roster-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search 22 agents"
              className="mb-2 w-full rounded-md border border-line bg-paper px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-faint"
            />
            <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto" aria-label="Agent roster (arrow keys move selection)" onKeyDown={onRosterKey}>
              {filtered.map((agent) => (
                <li key={agent.number}>
                  <button
                    type="button"
                    data-agent={agent.number}
                    onClick={() => setSelected(agent.number)}
                    aria-current={agent.number === selected ? "true" : undefined}
                    title={OFFICE_STATUS_STYLE[agent.status].label}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] ${
                      agent.number === selected ? "bg-forest-800 text-paper" : "text-ink-soft hover:bg-panel"
                    }`}
                  >
                    <StatusDot status={agent.status} />
                    <span className={`w-6 shrink-0 font-mono text-[11px] ${agent.number === selected ? "" : "text-ink-faint"}`}>
                      {String(agent.number).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{agent.name}</span>
                    {agent.queueCount ? <span className="font-mono text-[10px] text-ochre-700">{agent.queueCount}</span> : null}
                  </button>
                </li>
              ))}
              {filtered.length === 0 ? <li className="px-2 py-1.5 text-xs text-ink-faint">No agent matches “{query}”.</li> : null}
            </ul>
          </div>
        </aside>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <section className="card p-4" aria-label="Recent activity">
          <div className="eyebrow mb-2">Recent activity</div>
          {activity.length === 0 ? (
            <p className="text-sm text-ink-faint">No activity yet.</p>
          ) : (
            <ul className="max-h-64 space-y-1 overflow-y-auto">
              {activity.map((item) => {
                const agent = item.agentNumber ? byNumber.get(item.agentNumber) : undefined;
                return (
                  <li key={item.id} className="flex gap-3 text-[13px]">
                    <time className="w-28 shrink-0 font-mono text-[11px] text-ink-faint" dateTime={item.at}>
                      {timeFormat.format(new Date(item.at))}
                    </time>
                    {agent ? (
                      <button type="button" className="shrink-0 text-forest-300 hover:underline" onClick={() => setSelected(agent.number)}>
                        {agent.name}
                      </button>
                    ) : (
                      <span className="shrink-0 text-ink-faint">{item.actor}</span>
                    )}
                    <span className={`min-w-0 flex-1 truncate ${item.result === "refused" || item.result === "failed" ? "text-[#e0605a]" : "text-ink-soft"}`}>
                      {item.summary}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card p-4" aria-label="Status legend">
          <div className="eyebrow mb-2">Status</div>
          <ul className="space-y-1.5 text-[13px] text-ink-soft">
            {OFFICE_STATUSES.map((status) => (
              <li key={status} className="flex items-center gap-2">
                <StatusDot status={status} />
                <span className="flex-1">{OFFICE_STATUS_STYLE[status].label}</span>
                <span className="font-mono text-[11px] text-ink-faint">{counts[status]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-4 text-ink-faint">Gold markers float over robots with an approval waiting on you.</p>
        </section>
      </div>
    </div>
  );
}
