import { db } from "@/server/db";

export async function listActivity(filter: { result?: string; entityType?: string } = {}) {
  return db.activity.findMany({
    where: {
      result: filter.result || undefined,
      entityType: filter.entityType || undefined,
    },
    orderBy: { at: "desc" },
    take: 300,
  });
}

export async function auditSummary() {
  const groups = await db.activity.groupBy({ by: ["result"], _count: { _all: true } });
  return Object.fromEntries(groups.map((group) => [group.result, group._count._all]));
}
