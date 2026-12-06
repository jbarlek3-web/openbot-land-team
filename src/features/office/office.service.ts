import "server-only";
import { db } from "@/server/db";
import { DIVISION_LABELS, type Division } from "@/types/domain";
import type { OfficeAgent, OfficeActivityItem } from "./office.config";
import { deriveOfficeStatus } from "./office.status";

const ACTIVE_TASK_STATUSES = ["open", "in_progress", "blocked"];
const ACTIVITY_LIMIT = 20;

/**
 * Everything the office page needs in five parallel, indexed queries
 * (agents, lead counts by stage, tasks by owner/status, pending approvals by
 * requester, recent activity) — no per-agent queries.
 *
 * Only plain display fields are returned; owner names, scopes and record
 * details stay on the server.
 */
export async function getOfficeSnapshot(): Promise<{ agents: OfficeAgent[]; activity: OfficeActivityItem[] }> {
  const [agents, stageGroups, taskGroups, approvalGroups, activity] = await Promise.all([
    db.agent.findMany({ orderBy: { number: "asc" } }),
    db.lead.groupBy({ by: ["stage"], _count: { _all: true } }),
    db.task.groupBy({ by: ["owner", "status"], where: { status: { in: ACTIVE_TASK_STATUSES } }, _count: { _all: true } }),
    db.approval.groupBy({ by: ["requestedBy"], where: { status: "pending" }, _count: { _all: true } }),
    db.activity.findMany({
      orderBy: { at: "desc" },
      take: ACTIVITY_LIMIT,
      select: { id: true, at: true, actor: true, summary: true, result: true },
    }),
  ]);

  const byStage = new Map(stageGroups.map((group) => [group.stage, group._count._all]));
  const approvalsBy = new Map(approvalGroups.map((group) => [group.requestedBy, group._count._all]));
  const tasksBy = new Map<string, { open: number; blocked: number }>();
  for (const group of taskGroups) {
    const entry = tasksBy.get(group.owner) ?? { open: 0, blocked: 0 };
    if (group.status === "blocked") entry.blocked += group._count._all;
    else entry.open += group._count._all;
    tasksBy.set(group.owner, entry);
  }

  const officeAgents: OfficeAgent[] = agents.map((agent) => {
    let stages: string[] = [];
    try {
      stages = JSON.parse(agent.queueStagesJson) as string[];
    } catch {
      stages = [];
    }
    const queueCount = stages.reduce((sum, stage) => sum + (byStage.get(stage) ?? 0), 0);
    const tasks = tasksBy.get(agent.slug) ?? { open: 0, blocked: 0 };
    const pendingApprovals = approvalsBy.get(agent.slug) ?? 0;
    return {
      number: agent.number,
      slug: agent.slug,
      name: agent.name,
      division: DIVISION_LABELS[agent.division as Division] ?? agent.division,
      queueCount,
      openTasks: tasks.open,
      blockedTasks: tasks.blocked,
      pendingApprovals,
      status: deriveOfficeStatus({ queueCount, openTasks: tasks.open, blockedTasks: tasks.blocked, pendingApprovals }),
    };
  });

  const numberBySlug = new Map(officeAgents.map((agent) => [agent.slug, agent.number]));
  const officeActivity: OfficeActivityItem[] = activity.map((row) => ({
    id: row.id,
    at: row.at.toISOString(),
    actor: row.actor,
    agentNumber: numberBySlug.get(row.actor) ?? null,
    summary: row.summary,
    result: row.result,
  }));

  return { agents: officeAgents, activity: officeActivity };
}
