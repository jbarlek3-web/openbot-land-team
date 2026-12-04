"use server";

import { revalidatePath } from "next/cache";
import { promoteBatch, stageCsvImport } from "./intake.service";
import { backWithError, backWithOk } from "@/lib/action-result";
import { readRequiredString } from "@/lib/utils";
import { DomainError } from "@/server/errors";

const MAX_BYTES = 5 * 1024 * 1024;

export async function uploadCsvAction(formData: FormData): Promise<void> {
  let summary: string;
  try {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new DomainError("Choose a CSV file to stage.");
    if (file.size > MAX_BYTES) throw new DomainError("The file is larger than 5 MB. Split the batch.");
    if (!file.name.toLowerCase().endsWith(".csv")) throw new DomainError("Only .csv files are accepted.");

    const result = await stageCsvImport({
      templateKey: readRequiredString(formData.get("templateKey"), "template"),
      fileName: file.name,
      text: await file.text(),
    });
    summary = `${file.name}: ${result.rowCount} rows staged against ${result.template}. Promote the batch when the columns look right.`;
  } catch (error) {
    backWithError("/intake", error);
  }
  revalidatePath("/intake");
  backWithOk("/intake", summary);
}

export async function promoteBatchAction(formData: FormData): Promise<void> {
  let summary: string;
  try {
    const result = await promoteBatch(readRequiredString(formData.get("batchId"), "batch"));
    summary = result.stagedOnly
      ? `Batch staged only: ${result.note}`
      : `${result.created} created, ${result.skipped} skipped, ${result.errors.length} row error(s). ${result.note}`;
  } catch (error) {
    backWithError("/intake", error);
  }
  revalidatePath("/intake");
  backWithOk("/intake", summary);
}
