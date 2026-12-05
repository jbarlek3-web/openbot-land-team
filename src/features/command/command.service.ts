import { db } from "@/server/db";

export async function getCommandSnapshot() {
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 86_400_000);

  const [
    stageGroups,
    trackGroups,
    pendingApprovals,
    overdueTasks,
    dueSoonTasks,
    evidenceGroups,
    recentActivity,
    parcelCount,
    sampleCount,
    marketCount,
    presentable,
  ] = await Promise.all([
    db.lead.groupBy({ by: ["stage"], _count: { _all: true } }),
    db.lead.groupBy({ by: ["track"], _count: { _all: true } }),
    db.approval.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      take: 6,
    }),
    db.task.count({ where: { status: { in: ["open", "in_progress"] }, dueDate: { lt: now } } }),
    db.task.findMany({
      where: { status: { in: ["open", "in_progress"] }, dueDate: { gte: now, lte: weekAhead } },
      orderBy: { dueDate: "asc" },
      take: 8,
    }),
    db.evidence.groupBy({ by: ["label"], _count: { _all: true } }),
    db.activity.findMany({ orderBy: { at: "desc" }, take: 12 }),
    db.parcel.count(),
    db.parcel.count({ where: { recordClass: "sample" } }),
    db.market.count(),
    db.underwriting.findMany({ where: { presentable: true }, select: { outputsJson: true, uwId: true } }),
  ]);

  const stageCounts = Object.fromEntries(stageGroups.map((g) => [g.stage, g._count._all]));
  const trackCounts = Object.fromEntries(trackGroups.map((g) => [g.track, g._count._all]));
  const evidenceCounts = Object.fromEntries(evidenceGroups.map((g) => [g.label, g._count._all]));

  let presentableResidual = 0;
  for (const record of presentable) {
    try {
      const parsed = JSON.parse(record.outputsJson) as { maxRawLandOffer?: number };
      presentableResidual += parsed.maxRawLandOffer ?? 0;
    } catch {
      // A malformed stored model is surfaced on its own record, never guessed here.
    }
  }

  return {
    stageCounts,
    trackCounts,
    evidenceCounts,
    pendingApprovals,
    overdueTasks,
    dueSoonTasks,
    recentActivity,
    parcelCount,
    sampleCount,
    marketCount,
    presentableResidual,
    presentableCount: presentable.length,
  };
}

export type CommandSnapshot = Awaited<ReturnType<typeof getCommandSnapshot>>;
