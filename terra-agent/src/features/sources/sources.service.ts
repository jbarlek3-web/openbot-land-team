import { z } from "zod";
import { db } from "@/server/db";
import { logActivity } from "@/server/audit";
import { nextRef } from "@/server/sequence";
import { DomainError } from "@/server/errors";

export const pullRecordSchema = z.object({
  sourceName: z.string().min(2, "Source name is required."),
  sourceUrl: z.string().url("A valid source URL is required."),
  datasetTitle: z.string().min(2, "Dataset title is required."),
  publisher: z.string().optional(),
  metadataDate: z.string().optional(),
  retrievalDate: z.string().min(4, "Retrieval date is required."),
  agent: z.string().min(2, "Agent is required."),
  accessMethod: z.string().min(2, "Access method is required."),
  filters: z.string().optional(),
  layerNames: z.string().optional(),
  fieldsUsed: z.string().optional(),
  recordCount: z.string().optional(),
  license: z.string().optional(),
  personalDataFields: z.string().optional(),
  attribution: z.string().optional(),
  fileName: z.string().optional(),
  fileFormat: z.string().optional(),
  fileSize: z.string().optional(),
  fileHash: z.string().optional(),
  crs: z.string().optional(),
  version: z.string().optional(),
  evidenceUse: z.string().min(2, "Evidence use is required."),
  confirmationNeeded: z.string().min(2, "Name what still needs confirmation."),
  parcelKey: z.string().optional(),
});

export type PullRecordInput = z.infer<typeof pullRecordSchema>;

function parseDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function createPullRecord(raw: PullRecordInput, actor = "J. Barlek") {
  const parsed = pullRecordSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DomainError(parsed.error.issues.map((issue) => issue.message).join(" "));
  }
  const input = parsed.data;

  let parcelId: string | undefined;
  if (input.parcelKey) {
    const parcel = await db.parcel.findUnique({ where: { parcelKey: input.parcelKey }, select: { id: true } });
    if (!parcel) throw new DomainError(`Parcel ${input.parcelKey} not found. Record the pull without a parcel link or create the parcel first.`);
    parcelId = parcel.id;
  }

  const sourceId = await nextRef("SRC");
  const record = await db.sourceRecord.create({
    data: {
      sourceId,
      sourceName: input.sourceName,
      sourceUrl: input.sourceUrl,
      datasetTitle: input.datasetTitle,
      publisher: input.publisher,
      metadataDate: parseDate(input.metadataDate),
      retrievalDate: parseDate(input.retrievalDate) ?? new Date(),
      agent: input.agent,
      accessMethod: input.accessMethod,
      filters: input.filters,
      layerNames: input.layerNames,
      fieldsUsed: input.fieldsUsed,
      recordCount: input.recordCount ? Number(input.recordCount) : undefined,
      license: input.license,
      personalDataFields: input.personalDataFields,
      attribution: input.attribution,
      fileName: input.fileName,
      fileFormat: input.fileFormat,
      fileSize: input.fileSize,
      fileHash: input.fileHash,
      crs: input.crs,
      version: input.version,
      evidenceUse: input.evidenceUse,
      confirmationNeeded: input.confirmationNeeded,
      parcelId,
    },
  });

  await logActivity({
    actor,
    action: "source.pull_recorded",
    entityType: parcelId ? "parcel" : "source",
    entityId: parcelId ?? record.id,
    summary: `${sourceId} recorded: ${input.datasetTitle} (${input.sourceName}).`,
    detail: { evidenceUse: input.evidenceUse, confirmationNeeded: input.confirmationNeeded },
  });

  return record;
}

export async function listPullRecords() {
  return db.sourceRecord.findMany({
    include: { parcel: { select: { parcelKey: true } } },
    orderBy: { retrievalDate: "desc" },
    take: 200,
  });
}
