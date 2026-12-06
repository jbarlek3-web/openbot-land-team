"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { OFFICE_GREETING_AUDIO, type OfficeAgent } from "@/features/office/office.config";
import { OfficeScene } from "./OfficeScene";

/**
 * The office page: live 3D scene on the left, the 22-agent roster on the
 * right. Selecting in either place selects in both, and every robot links to
 * its real agent record, so the office is a view onto the app rather than a
 * separate demo. Nothing here sends messages or changes data.
 */
export function OfficeWorkspace({ agents }: { agents: OfficeAgent[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [paused, setPaused] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const byNumber = useMemo(() => new Map(agents.map((agent) => [agent.number, agent])), [agents]);
  const current = selected ? byNumber.get(selected) : undefined;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter(
      (agent) => agent.name.toLowerCase().includes(q) || agent.division.toLowerCase().includes(q) || String(agent.number) === q,
    );
  }, [agents, query]);

  const handleSelect = useCallback((agentNumber: number | null) => setSelected(agentNumber), []);

  const playGreeting = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().catch(() => undefined);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="h-[62vh] min-h-[360px] lg:h-[72vh]">
        <OfficeScene selected={selected} onSelect={handleSelect} paused={paused} />
      </div>

      <aside className="flex min-h-0 flex-col gap-3 lg:h-[72vh]">
        <div className="card p-4">
          {current ? (
            <div>
              <div className="eyebrow">Agent {current.number}</div>
              <div className="mt-1 font-display text-lg leading-tight text-ink">{current.name}</div>
              <div className="mt-1 text-xs text-ink-soft">{current.division}</div>
              <div className="mt-2 font-mono text-[11px] text-ink-faint">
                {current.queueCount} lead{current.queueCount === 1 ? "" : "s"} in queue
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/agents/${current.slug}`} className="rounded-md bg-forest-800 px-3 py-1.5 text-xs text-paper hover:bg-forest-700">
                  Open agent
                </Link>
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
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto" aria-label="Agent roster">
            {filtered.map((agent) => (
              <li key={agent.number}>
                <button
                  type="button"
                  onClick={() => setSelected(agent.number)}
                  aria-current={agent.number === selected ? "true" : undefined}
                  className={`flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-[13px] ${
                    agent.number === selected ? "bg-forest-800 text-paper" : "text-ink-soft hover:bg-panel"
                  }`}
                >
                  <span className={`w-6 shrink-0 font-mono text-[11px] ${agent.number === selected ? "" : "text-ink-faint"}`}>{String(agent.number).padStart(2, "0")}</span>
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
  );
}
