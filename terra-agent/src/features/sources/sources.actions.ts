"use server";

import { revalidatePath } from "next/cache";
import { createPullRecord, type PullRecordInput } from "./sources.service";
import { readRequiredString, readString } from "@/lib/utils";
import { backWithError, backWithOk } from "@/lib/action-result";

const FIELDS = [
  "publisher",
  "metadataDate",
  "filters",
  "layerNames",
  "fieldsUsed",
  "recordCount",
  "license",
  "personalDataFields",
  "attribution",
  "fileName",
  "fileFormat",
  "fileSize",
  "fileHash",
  "crs",
  "version",
  "parcelKey",
] as const;

export async function savePullRecordAction(formData: FormData): Promise<void> {
  let sourceId: string;
  try {
    const optional = Object.fromEntries(FIELDS.map((field) => [field, readString(formData.get(field))])) as Partial<PullRecordInput>;
    const record = await createPullRecord({
      ...optional,
      sourceName: readRequiredString(formData.get("sourceName"), "source name"),
      sourceUrl: readRequiredString(formData.get("sourceUrl"), "source URL"),
      datasetTitle: readRequiredString(formData.get("datasetTitle"), "dataset title"),
      retrievalDate: readRequiredString(formData.get("retrievalDate"), "retrieval date"),
      agent: readRequiredString(formData.get("agent"), "agent"),
      accessMethod: readRequiredString(formData.get("accessMethod"), "access method"),
      evidenceUse: readRequiredString(formData.get("evidenceUse"), "evidence use"),
      confirmationNeeded: readRequiredString(formData.get("confirmationNeeded"), "what still needs confirmation"),
    });
    sourceId = record.sourceId;
  } catch (error) {
    backWithError("/sources", error);
  }
  revalidatePath("/sources");
  backWithOk("/sources", `${sourceId} recorded with its metadata, filters and confirmation needs.`);
}
