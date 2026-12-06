import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { agentArtworkSrc } from "@/features/agents/agent-artwork";
import { getAgentDetail } from "@/features/agents/agents.service";
import { DIVISION_LABELS, STAGE_LABELS, type Division, type Stage } from "@/types/domain";
import { formatDate, titleCase } from "@/lib/utils";
import { Card, Chip, EmptyState, PageHeader, StageChip, Table, Td, Th, THead, TBody, Tr } from "@/components/ui/primitives";
import { secondaryButtonClass } from "@/components/ui/form";

export const dynamic = "force-dynamic";

export default async function AgentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const detail = await getAgentDetail(slug);
  if (!detail) notFound();
  const { agent, stages, skills, queue, tasks, activity } = detail;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${DIVISION_LABELS[agent.division as Division]} · Agent ${agent.number}`}
        title={agent.name}
        description={agent.mission}
        actions={
          <>
            {agent.isManager ? <Chip tone="border-forest-300 bg-forest-50 text-forest-800">Single Land Acquisition Manager</Chip> : null}
            <Link href={`/office?agent=${encodeURIComponent(agent.slug)}`} className={secondaryButtonClass}>
              View in office
            </Link>
            <Link href="/agents" className={secondaryButtonClass}>
              All agents
            </Link>
          </>
        }
      />

      <div className="relative h-44 w-full overflow-hidden rounded-lg border border-line sm:h-56">
        <Image src={agentArtworkSrc(agent.number)} alt="" fill priority sizes="100vw" className="object-cover" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <Card eyebrow="Playbook" title="Operating instructions">
            {agent.playbookMd ? (
              <div className="prose-playbook">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{agent.playbookMd}</ReactMarkdown>
              </div>
            ) : (
              <p className="text-sm text-ink-faint">No playbook text is stored for this agent in the current build.</p>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card eyebrow="Mandate" title="Primary output">
            <p className="text-[13px] leading-6 text-ink-soft">{agent.primaryOutput}</p>
            <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-[13px]">
              <div>
                <dt className="eyebrow">Reports to</dt>
                <dd className="mt-0.5">{agent.reportsTo}</dd>
              </div>
              <div>
                <dt className="eyebrow">Division</dt>
                <dd className="mt-0.5">{DIVISION_LABELS[agent.division as Division]}</dd>
              </div>
            </dl>
          </Card>

          <Card eyebrow="Skills" title={`${skills.length} linked skills`}>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((skill) => (
                <Chip key={skill} tone="border-line bg-panel/60 text-ink-soft">
                  {titleCase(skill)}
                </Chip>
              ))}
            </div>
          </Card>

          <Card eyebrow="Queue" title={stages.length ? "Leads in this agent's stages" : "No pipeline queue"}>
            {stages.length === 0 ? (
              <p className="text-sm text-ink-faint">This role does not own a pipeline stage.</p>
            ) : queue.length === 0 ? (
              <EmptyState title="Queue empty" description={`Stages: ${stages.map((stage: Stage) => STAGE_LABELS[stage]).join(", ")}.`} />
            ) : (
              <Table>
                <THead>
                  <Tr>
                    <Th>Parcel</Th>
                    <Th>Stage</Th>
                    <Th>Score</Th>
                  </Tr>
                </THead>
                <TBody>
                  {queue.slice(0, 12).map((lead) => (
                    <Tr key={lead.leadId}>
                      <Td>
                        <Link href={`/parcels/${lead.parcel.parcelKey}`} className="font-mono text-xs text-forest-800 underline decoration-forest-200">
                          {lead.parcel.parcelKey}
                        </Link>
                        {lead.parcel.recordClass === "sample" ? <span className="ml-1 text-[10px] uppercase text-ochre-700">sample</span> : null}
                      </Td>
                      <Td>
                        <StageChip stage={lead.stage as Stage} />
                      </Td>
                      <Td className="text-xs">{lead.qualificationScore ?? "—"}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>

          <Card eyebrow="Accountability" title="Open tasks">
            {tasks.length === 0 ? (
              <p className="text-sm text-ink-faint">No open tasks assigned.</p>
            ) : (
              <ul className="space-y-2">
                {tasks.slice(0, 10).map((task) => (
                  <li key={task.taskId} className="text-[12px] leading-5">
                    <div className="text-ink">{task.title}</div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">
                      {task.taskId} · due {formatDate(task.dueDate)} · {task.status}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card eyebrow="Trail" title="Recent agent activity">
            {activity.length === 0 ? (
              <p className="text-sm text-ink-faint">No activity recorded for this agent yet.</p>
            ) : (
              <ul className="space-y-2">
                {activity.slice(0, 8).map((row) => (
                  <li key={row.id} className="text-[12px] leading-5">
                    <div className="text-ink-soft">{row.summary}</div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{row.action}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
