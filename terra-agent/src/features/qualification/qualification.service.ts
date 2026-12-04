import { db } from "@/server/db";
import { logActivity } from "@/server/audit";
import { nextRef } from "@/server/sequence";
import { DomainError } from "@/server/errors";
import { scoreQualification, type ScoreEntry } from "./qualification";

export async function saveQualification(input: {
  leadId: string;
  entries: ScoreEntry[];
  actor?: string;
}) {
  const lead = await db.lead.findUnique({
    where: { leadId: input.leadId },
    include: { parcel: true, screenings: { orderBy: { screenedAt: "desc" }, take: 1 } },
  });
  if (!lead) throw new DomainError(`Lead ${input.leadId} not found.`);

  const latestScreen = lead.screenings[0];
  const fatalOverride = latestScreen?.recommendation === "pass";
  const result = scoreQualification(input.entries, { fatalOverride });
  const taskRef = await nextRef("T");
  const actor = input.actor ?? "land-acquisition-manager";

  await db.qualification.create({
    data: {
      parcelId: lead.parcelId,
      leadId: lead.id,
      total: result.total,
      band: result.band,
      itemsJson: JSON.stringify(input.entries),
      missingJson: JSON.stringify(result.missing),
      fatalOverride: result.fatalOverride,
      scoredBy: actor,
    },
  });

  const stage = result.band === "present_for_underwriting" ? "qualified" : result.band === "hold_for_evidence" ? "hold" : "pass";

  await db.lead.update({
    where: { leadId: input.leadId },
    data: {
      qualificationScore: result.total,
      stage,
      nextStep:
        result.band === "present_for_underwriting"
          ? "Prepare underwriting packet"
          : result.band === "hold_for_evidence"
            ? `Hold for ${result.missing.length} missing scorecard item(s)`
            : "Pass or long-term nurture only",
      nextStepOwner: "land-acquisition-manager",
      nextStepDate: new Date(Date.now() + 3 * 86_400_000),
    },
  });

  await db.task.create({
    data: {
      taskId: taskRef,
      title: `Qualification ${result.total}/100 on ${lead.parcel.parcelKey} — ${result.band.replaceAll("_", " ")}`,
      owner: "land-acquisition-manager",
      dueDate: new Date(Date.now() + 3 * 86_400_000),
      status: "open",
      linkedType: "lead",
      linkedId: lead.id,
      notes: result.missing.map((m) => `${m.label} (${m.points} pts)`).join("; ") || "All scorecard evidence present.",
      recordClass: lead.recordClass,
    },
  });

  await logActivity({
    actor,
    action: "qualification.scored",
    entityType: "lead",
    entityId: lead.id,
    summary: `${lead.parcel.parcelKey} scored ${result.total}/100 — ${result.band.replaceAll("_", " ")}.`,
    detail: { missing: result.missing, fatalOverride },
  });

  return result;
}
