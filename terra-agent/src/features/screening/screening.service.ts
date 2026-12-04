import { db } from "@/server/db";
import { logActivity } from "@/server/audit";
import { nextRef } from "@/server/sequence";
import { DomainError } from "@/server/errors";
import { evaluateScreening, type ScreenCheck } from "./screening";

export interface SaveScreeningInput {
  leadId: string;
  fatalFlaws: ScreenCheck[];
  trackFit: ScreenCheck[];
  actor?: string;
}

export async function saveScreening(input: SaveScreeningInput) {
  const lead = await db.lead.findUnique({ where: { leadId: input.leadId }, include: { parcel: true } });
  if (!lead) throw new DomainError(`Lead ${input.leadId} not found.`);

  const result = evaluateScreening({ fatalFlaws: input.fatalFlaws, trackFit: input.trackFit });
  const taskRef = await nextRef("T");
  const actor = input.actor ?? "site-feasibility-analyst";

  const screening = await db.screening.create({
    data: {
      parcelId: lead.parcelId,
      leadId: lead.id,
      trackFit: result.trackFit,
      fatalFlaw: result.fatalFlaw,
      checklistJson: JSON.stringify({ fatalFlaws: input.fatalFlaws, trackFit: input.trackFit, reasons: result.reasons }),
      recommendation: result.recommendation,
      screenedBy: actor,
      evidenceLabel: "unverified",
    },
  });

  const stage = result.recommendation === "pursue" ? "screened" : result.recommendation === "hold" ? "hold" : "pass";
  await db.lead.update({
    where: { leadId: input.leadId },
    data: {
      screenResult: result.recommendation,
      stage,
      nextStep:
        result.recommendation === "pursue"
          ? "Agent 3 review and outreach queue ranking"
          : result.recommendation === "hold"
            ? `Hold for named evidence: ${result.reasons.join(" ")}`
            : `Pass recorded: ${result.reasons.join(" ")}`,
      nextStepOwner: result.recommendation === "pursue" ? "land-acquisition-manager" : "land-acquisition-manager",
      nextStepDate: new Date(Date.now() + 2 * 86_400_000),
    },
  });

  await db.task.create({
    data: {
      taskId: taskRef,
      title: `${result.recommendation === "pursue" ? "Review screen and rank outreach for" : "Record decision on"} ${lead.parcel.parcelKey}`,
      owner: "land-acquisition-manager",
      dueDate: new Date(Date.now() + 2 * 86_400_000),
      status: "open",
      linkedType: "lead",
      linkedId: lead.id,
      notes: result.reasons.join(" "),
      recordClass: lead.recordClass,
    },
  });

  await logActivity({
    actor,
    action: "screening.saved",
    entityType: "lead",
    entityId: lead.id,
    summary: `${lead.parcel.parcelKey} screened: ${result.recommendation} (fatal flaw ${result.fatalFlaw}, track fit ${result.trackFit}).`,
    detail: { reasons: result.reasons, screeningId: screening.id },
  });

  return { screening, result };
}
