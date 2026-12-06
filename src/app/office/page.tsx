import { PageHeader } from "@/components/ui/primitives";
import { agentQueueCounts, listAgents } from "@/features/agents/agents.service";
import { OfficeWorkspace } from "@/features/office/components/OfficeWorkspace";
import type { OfficeAgent } from "@/features/office/office.config";
import { DIVISION_LABELS, type Division } from "@/types/domain";

export const dynamic = "force-dynamic";
export const metadata = { title: "Office" };

export default async function OfficePage() {
  const [agents, queueCounts] = await Promise.all([listAgents(), agentQueueCounts()]);

  // Only plain, non-sensitive fields cross to the client component.
  const roster: OfficeAgent[] = agents.map((agent) => ({
    number: agent.number,
    slug: agent.slug,
    name: agent.name,
    division: DIVISION_LABELS[agent.division as Division] ?? agent.division,
    queueCount: queueCounts.get(agent.slug) ?? 0,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Company"
        title="AI Agent Land Development office"
        description="The 22 agents at work. Tap a robot to see its live queue and open its record. The office is a view only — messages, tasks and approvals still run through their own screens and gates."
      />
      <OfficeWorkspace agents={roster} />
    </div>
  );
}
