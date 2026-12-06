"use client";

import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  OFFICE_GREETING_AUDIO,
  type OfficeActivityItem,
  type OfficeAgent,
} from "@/features/office/office.config";
import {
  OFFICE_STATUS_STYLE,
  OFFICE_STATUSES,
  type OfficeStatus,
} from "@/features/office/office.status";
import { OfficeScene } from "./OfficeScene";

interface OfficeWorkspaceProps {
  agents: OfficeAgent[];
  activity: OfficeActivityItem[];
  initialSelected: number | null;
}

function StatusDot({ status }: { status: OfficeStatus }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: OFFICE_STATUS_STYLE[status].css }}
    />
  );
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/**
 * The office page: live 3D scene, the 22-agent roster with live status, and
 * the recent activity feed. Selecting anywhere selects everywhere, and the
 * selection is mirrored to ?agent=<slug> so it can be shared or bookmarked.
 * Nothing here sends messages or changes data.
 */
export function OfficeWorkspace({
  agents,
  activity,
  initialSelected,
}: OfficeWorkspaceProps) {
  const [selected, setSelected] = useState<number | null>(initialSelected);
  const [query, setQuery] = useState("");
  const [paused, setPaused] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Respect reduced-motion: start paused (the operator can still resume).
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      setPaused(true);
  }, []);

  const byNumber = useMemo(
    () => new Map(agents.map((agent) => [agent.number, agent])),
    [agents],
  );
  const statuses = useMemo(
    () =>
      Object.fromEntries(
        agents.map((agent) => [agent.number, agent.status]),
      ) as Record<number, OfficeStatus>,
    [agents],
  );
  const counts = useMemo(() => {
    const result = Object.fromEntries(
      OFFICE_STATUSES.map((status) => [status, 0]),
    ) as Record<OfficeStatus, number>;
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
      (agent) =>
        agent.name.toLowerCase().includes(q) ||
        agent.division.toLowerCase().includes(q) ||
        String(agent.number) === q,
    );
  }, [agents, query]);

  const handleSelect = useCallback(
    (agentNumber: number | null) => setSelected(agentNumber),
    [],
  );

  const onRosterKey = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (filtered.length === 0) return;
    const index = filtered.findIndex((agent) => agent.number === selected);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next =
      filtered[(index + step + filtered.length) % filtered.length] ??
      filtered[0];
    if (!next) return;
    setSelected(next.number);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`[data-agent="${next.number}"]`)
      ?.focus();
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
          <OfficeScene
            selected={selected}
            onSelect={handleSelect}
            paused={paused}
            statuses={statuses}
          />
        </div>

        <aside className="flex min-h-0 flex-col gap-3 lg:h-[72vh]">
          <Card padding={4} aria-live="polite">
            {current ? (
              <div>
                <Text type="supporting" color="secondary">
                  Agent {current.number}
                </Text>
                <Heading level={4} accessibilityLevel={2}>
                  {current.name}
                </Heading>
                <Text type="supporting" color="secondary" display="block">
                  {current.division}
                </Text>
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
                      {current.blockedTasks
                        ? ` (${current.blockedTasks} blocked)`
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt>Approvals</dt>
                    <dd className="text-ink">{current.pendingApprovals}</dd>
                  </div>
                </dl>
                <HStack gap={2} wrap="wrap" paddingBlockStart={3}>
                  <Button
                    variant="primary"
                    size="sm"
                    label="Open agent"
                    href={`/agents/${current.slug}`}
                  />
                  {current.pendingApprovals ? (
                    <Button
                      size="sm"
                      label="Review approvals"
                      href="/approvals"
                    />
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    label="Clear"
                    onClick={() => setSelected(null)}
                  />
                </HStack>
              </div>
            ) : (
              <Text color="secondary">
                Tap a robot in the office or pick one from the roster.
              </Text>
            )}
          </Card>

          <HStack gap={2}>
            <Button
              size="sm"
              label="Welcome · Agent 22"
              onClick={playGreeting}
            />
            <Button
              size="sm"
              label={paused ? "Resume" : "Pause"}
              aria-pressed={paused}
              onClick={() => setPaused((value) => !value)}
            />
            {/* No autoplay: browsers block it, and the operator chooses when to hear it. */}
            <audio ref={audioRef} src={OFFICE_GREETING_AUDIO} preload="none" />
          </HStack>

          <Card padding={3} className="flex min-h-0 flex-1 flex-col gap-2">
            <TextInput
              type="search"
              label="Search agents"
              isLabelHidden
              size="sm"
              value={query}
              onChange={(value) => setQuery(value)}
              placeholder="Search 22 agents"
            />
            <ul
              className="min-h-0 flex-1 space-y-0.5 overflow-y-auto"
              aria-label="Agent roster (arrow keys move selection)"
              onKeyDown={onRosterKey}
            >
              {filtered.map((agent) => (
                <li key={agent.number}>
                  <button
                    type="button"
                    data-agent={agent.number}
                    onClick={() => setSelected(agent.number)}
                    aria-current={
                      agent.number === selected ? "true" : undefined
                    }
                    title={OFFICE_STATUS_STYLE[agent.status].label}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] ${
                      agent.number === selected
                        ? "bg-parchment font-medium text-ink"
                        : "text-ink-soft hover:bg-parchment"
                    }`}
                  >
                    <StatusDot status={agent.status} />
                    <span className="w-6 shrink-0 font-mono text-[11px] text-ink-faint">
                      {String(agent.number).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {agent.name}
                    </span>
                    {agent.queueCount ? (
                      <span className="font-mono text-[11px] text-ink-faint">
                        {agent.queueCount}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
              {filtered.length === 0 ? (
                <li className="px-2 py-1.5 text-xs text-ink-faint">
                  No agent matches “{query}”.
                </li>
              ) : null}
            </ul>
          </Card>
        </aside>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <Card padding={4} aria-label="Recent activity">
          <VStack gap={2}>
            <Heading level={4} accessibilityLevel={2}>
              Recent activity
            </Heading>
            {activity.length === 0 ? (
              <Text color="secondary">No activity yet.</Text>
            ) : (
              <ul className="max-h-64 space-y-1 overflow-y-auto">
                {activity.map((item) => {
                  const agent = item.agentNumber
                    ? byNumber.get(item.agentNumber)
                    : undefined;
                  return (
                    <li key={item.id} className="flex gap-3 text-[13px]">
                      <time
                        className="w-28 shrink-0 font-mono text-[11px] text-ink-faint"
                        dateTime={item.at}
                      >
                        {timeFormat.format(new Date(item.at))}
                      </time>
                      {agent ? (
                        <button
                          type="button"
                          className="shrink-0 text-forest-700 hover:underline"
                          onClick={() => setSelected(agent.number)}
                        >
                          {agent.name}
                        </button>
                      ) : (
                        <span className="shrink-0 text-ink-faint">
                          {item.actor}
                        </span>
                      )}
                      <span
                        className={`min-w-0 flex-1 truncate ${item.result === "refused" || item.result === "failed" ? "text-rust" : "text-ink-soft"}`}
                      >
                        {item.summary}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </VStack>
        </Card>

        <Card padding={4} aria-label="Status legend">
          <VStack gap={2}>
            <Heading level={4} accessibilityLevel={2}>
              Status
            </Heading>
            <ul className="space-y-1.5 text-[13px] text-ink-soft">
              {OFFICE_STATUSES.map((status) => (
                <li key={status} className="flex items-center gap-2">
                  <StatusDot status={status} />
                  <span className="flex-1">
                    {OFFICE_STATUS_STYLE[status].label}
                  </span>
                  <span className="font-mono text-[11px] text-ink-faint">
                    {counts[status]}
                  </span>
                </li>
              ))}
            </ul>
            <Text type="supporting" color="secondary">
              Gold markers float over robots with an approval waiting on you.
            </Text>
          </VStack>
        </Card>
      </div>
    </div>
  );
}
