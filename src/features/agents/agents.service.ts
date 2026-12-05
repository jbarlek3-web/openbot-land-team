import { db } from "@/server/db";
import type { Stage } from "@/types/domain";

export async function listAgents() {
  return db.agent.findMany({ orderBy: { number: "asc" } });
}

export async function getAgentDetail(slug: string) {
  const agent = await db.agent.findUnique({ where: { slug } });
  if (!agent) return null;

  const stages = JSON.parse(agent.queueStagesJson) as Stage[];
  const skills = JSON.parse(agent.skillsJson) as string[];

  const [queue, tasks, activity] = await Promise.all([
    stages.length
      ? db.lead.findMany({
          where: { stage: { in: stages } },
          include: {
            parcel: { select: { parcelKey: true, county: true, municipality: true, recordClass: true } },
            owner: { select: { legalName: true, authorityStatus: true } },
          },
          orderBy: { updatedAt: "desc" },
          take: 60,
        })
      : Promise.resolve([]),
    db.task.findMany({
      where: { owner: slug, status: { in: ["open", "in_progress", "blocked"] } },
      orderBy: { dueDate: "asc" },
      take: 40,
    }),
    db.activity.findMany({ where: { actor: slug }, orderBy: { at: "desc" }, take: 20 }),
  ]);

  return { agent, stages, skills, queue, tasks, activity };
}

export type AgentDetail = NonNullable<Awaited<ReturnType<typeof getAgentDetail>>>;

/** Lead counts by stage, mapped onto each agent's queue stages. */
export async function agentQueueCounts(): Promise<Map<string, number>> {
  const [agents, groups] = await Promise.all([
    listAgents(),
    db.lead.groupBy({ by: ["stage"], _count: { _all: true } }),
  ]);
  const byStage = new Map(groups.map((group) => [group.stage, group._count._all]));
  const counts = new Map<string, number>();
  for (const agent of agents) {
    const stages = JSON.parse(agent.queueStagesJson) as string[];
    counts.set(
      agent.slug,
      stages.reduce((sum, stage) => sum + (byStage.get(stage) ?? 0), 0),
    );
  }
  return counts;
}
