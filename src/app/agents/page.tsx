import Image from "next/image";
import Link from "next/link";
import { agentArtworkSrc } from "@/features/agents/agent-artwork";
import { agentQueueCounts, listAgents } from "@/features/agents/agents.service";
import { DIVISION_LABELS, DIVISIONS, type Division } from "@/types/domain";
import { PageHeader, Card, Chip } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";
export const metadata = { title: "Agents" };

export default async function AgentsPage() {
  const [agents, queueCounts] = await Promise.all([listAgents(), agentQueueCounts()]);

  return (
    <div>
      <PageHeader
        eyebrow="Company"
        title="The 22 agents"
        description="Five divisions, one Land Acquisition Manager (Agent 3), and a named playbook and skill set for each role. Agents do not hire, spend, contact, sign or publish without a gate."
      />

      <div className="space-y-8">
        {DIVISIONS.map((division: Division) => {
          const members = agents.filter((agent) => agent.division === division);
          if (members.length === 0) return null;
          return (
            <section key={division}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="font-display text-xl text-ink">{DIVISION_LABELS[division]}</h2>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{members.length} agents</span>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {members.map((agent) => (
                  <Link key={agent.slug} href={`/agents/${agent.slug}`} className="card group overflow-hidden transition-colors hover:border-forest-300 hover:bg-panel">
                    <div className="relative h-28 w-full">
                      <Image src={agentArtworkSrc(agent.number)} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
                    </div>
                    <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">Agent {agent.number}</div>
                        <h3 className="mt-1 font-display text-lg leading-snug text-ink group-hover:text-forest-800">{agent.name}</h3>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {agent.isManager ? <Chip tone="border-forest-300 bg-forest-50 text-forest-800">Manager</Chip> : null}
                        <Chip tone="border-line bg-parchment/60 text-ink-soft">{queueCounts.get(agent.slug) ?? 0} queued</Chip>
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-3 text-[13px] leading-6 text-ink-soft">{agent.mission}</p>
                    <div className="mt-3 border-t border-line pt-2 text-[11px] text-ink-faint">Reports to {agent.reportsTo}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <Card className="mt-8" eyebrow="Boundary" title="What agents never do without J. Barlek">
        <p className="text-[13px] leading-6 text-ink-soft">
          No owner or broker contact; no price or terms quoted; no signature, deposit or spend; no publication or upload; and no
          claim of client affiliation. Each of those actions has a gate with an exact scope and an expiry.
        </p>
      </Card>
    </div>
  );
}
