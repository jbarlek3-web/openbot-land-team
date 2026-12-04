import type { Prisma, PrismaClient } from "@prisma/client";
import { db } from "@/server/db";

type DbLike = PrismaClient | Prisma.TransactionClient;

export interface ActivityInput {
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  detail?: unknown;
  gate?: string;
  result?: "info" | "permitted" | "refused" | "failed";
}

/** Append-only audit row. Never updated or deleted by application code. */
export async function logActivity(input: ActivityInput, client: DbLike = db): Promise<void> {
  await client.activity.create({
    data: {
      actor: input.actor,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      detailJson: input.detail === undefined ? null : JSON.stringify(input.detail),
      gate: input.gate ?? null,
      result: input.result ?? "info",
    },
  });
}
