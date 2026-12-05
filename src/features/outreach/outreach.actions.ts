"use server";

import { revalidatePath } from "next/cache";
import { requestOutreachApproval, recordOutreach } from "./outreach.service";
import { CHANNELS, type Channel } from "@/types/domain";
import { backWithError, backWithOk } from "@/lib/action-result";
import { readRequiredString, readString } from "@/lib/utils";
import { DomainError } from "@/server/errors";

function outreachInput(formData: FormData) {
  const channel = readRequiredString(formData.get("channel"), "channel");
  if (!(CHANNELS as readonly string[]).includes(channel)) throw new DomainError("Unknown outreach channel.");
  return {
    leadId: readRequiredString(formData.get("leadId"), "lead"),
    campaignId: readRequiredString(formData.get("campaignId"), "campaign ID"),
    channel: channel as Channel,
    copyVersion: readRequiredString(formData.get("copyVersion"), "copy version"),
    senderIdentity: readRequiredString(formData.get("senderIdentity"), "sender identity"),
  };
}

export async function requestOutreachApprovalAction(formData: FormData): Promise<void> {
  const parcelKey = readRequiredString(formData.get("parcelKey"), "parcel");
  const path = `/parcels/${parcelKey}`;
  try {
    await requestOutreachApproval(outreachInput(formData));
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  backWithOk(path, "Outreach approval requested. No contact may occur until J. Barlek approves this exact campaign, copy and sender.");
}

export async function recordOutreachAction(formData: FormData): Promise<void> {
  const parcelKey = readRequiredString(formData.get("parcelKey"), "parcel");
  const path = `/parcels/${parcelKey}`;
  let outreachId: string;
  try {
    const result = await recordOutreach({ ...outreachInput(formData), contactId: readString(formData.get("contactId")) });
    outreachId = result.outreachId;
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  backWithOk(path, `Outreach ${outreachId} queued under an approved gate. Mark it sent only after the exact approved action occurs.`);
}
