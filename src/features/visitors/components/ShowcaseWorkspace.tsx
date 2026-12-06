"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { OfficeScene } from "@/features/office/components/OfficeScene";
import { OFFICE_GREETING_AUDIO } from "@/features/office/office.config";
import type { OfficeStatus } from "@/features/office/office.status";

export interface ShowcaseAgent {
  number: number;
  name: string;
  division: string;
  mission: string;
}

/**
 * Read-only office for visitors: the 3D scene and the 22 roles from the
 * public catalog. No live queues, records, approvals or links into the app.
 */
export function ShowcaseWorkspace({ agents }: { agents: ShowcaseAgent[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const byNumber = useMemo(() => new Map(agents.map((agent) => [agent.number, agent])), [agents]);
  const statuses = useMemo(
    () => Object.fromEntries(agents.map((agent) => [agent.number, "idle"])) as Record<number, OfficeStatus>,
    [agents],
  );
  const current = selected ? byNumber.get(selected) : undefined;
  const handleSelect = useCallback((agentNumber: number | null) => setSelected(agentNumber), []);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="h-[62vh] min-h-[360px] lg:h-[74vh]">
        <OfficeScene selected={selected} onSelect={handleSelect} paused={false} statuses={statuses} />
      </div>
      <aside className="flex min-h-0 flex-col gap-3 lg:h-[74vh]">
        <Card padding={4} aria-live="polite">
          {current ? (
            <VStack gap={1}>
              <Text type="supporting" color="secondary">
                Agent {current.number} · {current.division}
              </Text>
              <Heading level={4} accessibilityLevel={2}>
                {current.name}
              </Heading>
              <Text color="secondary" as="p">
                {current.mission}
              </Text>
            </VStack>
          ) : (
            <Text color="secondary">Tap a robot, or pick a role below, to see what each agent does.</Text>
          )}
        </Card>
        <HStack gap={2}>
          <Button
            size="sm"
            label="Welcome · Agent 22"
            onClick={() => {
              const audio = audioRef.current;
              if (!audio) return;
              audio.currentTime = 0;
              audio.play().catch(() => undefined);
            }}
          />
          <audio ref={audioRef} src={OFFICE_GREETING_AUDIO} preload="none" />
        </HStack>
        <Card padding={3} className="flex min-h-0 flex-1 flex-col">
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto" aria-label="The 22 agents">
            {agents.map((agent) => (
              <li key={agent.number}>
                <button
                  type="button"
                  onClick={() => setSelected(agent.number)}
                  aria-current={agent.number === selected ? "true" : undefined}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] ${
                    agent.number === selected ? "bg-parchment font-medium text-ink" : "text-ink-soft hover:bg-parchment"
                  }`}
                >
                  <span className="w-6 shrink-0 font-mono text-[11px] text-ink-faint">{String(agent.number).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1 truncate">{agent.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </aside>
    </div>
  );
}
