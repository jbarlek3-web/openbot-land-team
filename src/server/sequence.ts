import { db } from "@/server/db";

/**
 * Human-readable record reference, e.g. L-0007, UW-0003, APR-0012.
 * SQLite serializes writers, so the upsert+increment is atomic enough for this
 * single-operator system. The unique constraint on each ref is the final guard.
 */
export async function nextRef(prefix: string): Promise<string> {
  const row = await db.sequence.upsert({
    where: { key: prefix },
    create: { key: prefix, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${prefix}-${String(row.value).padStart(4, "0")}`;
}
