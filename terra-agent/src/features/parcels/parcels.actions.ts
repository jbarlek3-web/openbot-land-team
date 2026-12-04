"use server";

import { revalidatePath } from "next/cache";
import { createParcelWithLead, advanceLeadStage, addEvidence } from "./parcels.service";
import { saveScreening } from "@/features/screening/screening.service";
import { saveQualification } from "@/features/qualification/qualification.service";
import { FATAL_FLAWS, TRACK_FIT_CRITERIA, type ScreenCheck, type ScreenStatus } from "@/features/screening/screening";
import { SCORECARD, type CriterionStatus, type ScoreEntry } from "@/features/qualification/qualification";
import { isTrack, isStage, isEvidenceLabel } from "@/types/domain";
import { backWithError, backWithOk } from "@/lib/action-result";
import { parseOptionalDate, parseOptionalNumber, readRequiredString, readString } from "@/lib/utils";
import { DomainError } from "@/server/errors";
import { db } from "@/server/db";

function required(formData: FormData, field: string): string {
  try {
    return readRequiredString(formData.get(field), field);
  } catch (error) {
    throw new DomainError(error instanceof Error ? error.message : `${field} is required.`);
  }
}

export async function createParcelAction(formData: FormData): Promise<void> {
  let parcelKey: string;
  try {
    const track = required(formData, "track");
    if (!isTrack(track)) throw new DomainError("Choose one of the three approved tracks.");
    const result = await createParcelWithLead({
      state: required(formData, "state"),
      county: required(formData, "county"),
      parcelId: required(formData, "parcelId"),
      municipality: readString(formData.get("municipality")),
      address: readString(formData.get("address")),
      track,
      sourceName: required(formData, "sourceName"),
      sourceDate: parseOptionalDate(formData.get("sourceDate")) ?? new Date(),
      ownerLegalName: readString(formData.get("ownerLegalName")),
      ownerType: readString(formData.get("ownerType")),
      recordedAcres: parseOptionalNumber(formData.get("recordedAcres")),
      gisAcres: parseOptionalNumber(formData.get("gisAcres")),
      zoningIndication: readString(formData.get("zoningIndication")),
      zoningSource: readString(formData.get("zoningSource")),
      accessStatus: readString(formData.get("accessStatus")),
      frontageStatus: readString(formData.get("frontageStatus")),
      utilityPath: readString(formData.get("utilityPath")),
      notes: readString(formData.get("notes")),
    });
    parcelKey = result.parcelKey;
  } catch (error) {
    backWithError("/pipeline/new", error);
  }
  revalidatePath("/pipeline");
  revalidatePath("/");
  backWithOk(`/parcels/${parcelKey}`, "Parcel and lead created. Evidence starts unverified until a named source is recorded.");
}

function screenStatus(value: FormDataEntryValue | null): ScreenStatus {
  const raw = readString(value) ?? "unknown";
  return raw === "clear" || raw === "flag" || raw === "unknown" ? raw : "unknown";
}

function screenChecks(formData: FormData, prefix: string, criteria: readonly { key: string; label: string }[]): ScreenCheck[] {
  return criteria.map((criterion) => ({
    key: criterion.key,
    label: criterion.label,
    status: screenStatus(formData.get(`${prefix}:${criterion.key}`)),
    note: readString(formData.get(`${prefix}-note:${criterion.key}`)),
  }));
}

export async function screenLeadAction(formData: FormData): Promise<void> {
  const parcelKey = required(formData, "parcelKey");
  const path = `/parcels/${parcelKey}`;
  try {
    const leadId = required(formData, "leadId");
    const lead = await db.lead.findUnique({ where: { leadId }, select: { track: true } });
    if (!lead) throw new DomainError("Lead not found.");
    if (!isTrack(lead.track)) throw new DomainError("Lead track is not recognized.");
    await saveScreening({
      leadId,
      fatalFlaws: screenChecks(formData, "fatal", FATAL_FLAWS),
      trackFit: screenChecks(formData, "fit", TRACK_FIT_CRITERIA[lead.track]),
    });
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  backWithOk(path, "Screen saved. The lead stage now follows the screen recommendation.");
}

function criterionStatus(value: FormDataEntryValue | null): CriterionStatus {
  const raw = readString(value) ?? "missing";
  return raw === "met" || raw === "conflict" ? raw : "missing";
}

export async function scoreLeadAction(formData: FormData): Promise<void> {
  const parcelKey = required(formData, "parcelKey");
  const path = `/parcels/${parcelKey}`;
  try {
    const entries: ScoreEntry[] = SCORECARD.flatMap((category) =>
      category.criteria.map((criterion) => ({
        criterionKey: criterion.key,
        status: criterionStatus(formData.get(`score:${criterion.key}`)),
        note: readString(formData.get(`score-note:${criterion.key}`)),
      })),
    );
    await saveQualification({ leadId: required(formData, "leadId"), entries });
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  backWithOk(path, "Qualification scored. Only present evidence scores; missing items are named.");
}

export async function advanceStageAction(formData: FormData): Promise<void> {
  const parcelKey = required(formData, "parcelKey");
  const path = `/parcels/${parcelKey}`;
  try {
    const toStage = required(formData, "toStage");
    if (!isStage(toStage)) throw new DomainError("Unknown stage.");
    await advanceLeadStage({
      leadId: required(formData, "leadId"),
      toStage,
      note: readString(formData.get("note")),
    });
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  backWithOk(path, "Stage advanced and recorded in the audit log.");
}

export async function addEvidenceAction(formData: FormData): Promise<void> {
  const parcelKey = required(formData, "parcelKey");
  const path = `/parcels/${parcelKey}`;
  try {
    const label = required(formData, "label");
    if (!isEvidenceLabel(label)) throw new DomainError("Unknown evidence label.");
    await addEvidence({
      entityType: readString(formData.get("entityType")) ?? "parcel",
      entityId: required(formData, "entityId"),
      parcelKey,
      field: required(formData, "field"),
      label,
      sourceName: readString(formData.get("sourceName")),
      sourceDate: parseOptionalDate(formData.get("sourceDate")),
      note: readString(formData.get("note")),
    });
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  backWithOk(path, "Evidence recorded with its label, source and date.");
}
