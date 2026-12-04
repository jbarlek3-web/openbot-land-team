import { db } from "@/server/db";
import { logActivity } from "@/server/audit";
import { nextRef } from "@/server/sequence";
import { DomainError } from "@/server/errors";
import { assertGate, createApprovalRequest } from "@/features/approvals/approvals.service";
import { buildPriceScope } from "@/features/approvals/scopes";
import { advanceLeadStage } from "@/features/parcels/parcels.service";
import { computeUnderwriting, MODEL_NAME, MODEL_VERSION, type UnderwritingInputs } from "./underwriting";
import type { Track } from "@/types/domain";

export interface UnderwritingView {
  id: string;
  uwId: string;
  parcelKey: string;
  parcelId: string;
  track: Track;
  recommendation: string;
  presentable: boolean;
  inputs: UnderwritingInputs;
  outputs: ReturnType<typeof computeUnderwriting>;
  approvalId: string | null;
  createdAt: Date;
  leadId: string | null;
}

export async function createUnderwriting(input: {
  leadId: string;
  inputs: UnderwritingInputs;
  recommendation: "pursue" | "hold" | "pass";
  actor?: string;
}) {
  const lead = await db.lead.findUnique({ where: { leadId: input.leadId }, include: { parcel: true } });
  if (!lead) throw new DomainError(`Lead ${input.leadId} not found.`);
  if (lead.track !== input.inputs.track) {
    throw new DomainError("The underwriting track must match the lead track.");
  }
  if (lead.stage !== "qualified" && lead.stage !== "underwriting") {
    throw new DomainError(
      `Lead ${lead.leadId} must be qualified before underwriting (currently ${lead.stage}).`,
    );
  }

  const outputs = computeUnderwriting(input.inputs);
  let opportunity = await db.opportunity.findFirst({ where: { leadId: lead.id } });
  if (!opportunity) {
    opportunity = await db.opportunity.create({
      data: {
        opportunityId: await nextRef("OPP"),
        leadId: lead.id,
        track: lead.track,
        accountableAgent: "land-acquisition-manager",
      },
    });
  }

  const uwId = await nextRef("UW");
  const actor = input.actor ?? "land-acquisition-manager";

  const underwriting = await db.underwriting.create({
    data: {
      uwId,
      parcelId: lead.parcelId,
      opportunityId: opportunity.id,
      track: lead.track,
      modelName: MODEL_NAME,
      modelVersion: MODEL_VERSION,
      inputsJson: JSON.stringify(input.inputs),
      outputsJson: JSON.stringify(outputs),
      recommendation: input.recommendation,
      presentable: outputs.presentable,
      reviewer: "budget-analyst",
      reviewDate: new Date(),
      recordClass: lead.recordClass,
    },
  });

  await db.lead.update({
    where: { leadId: lead.leadId },
    data: {
      nextStep: outputs.presentable
        ? "Agent 16 arithmetic and cost-evidence check, then present to J. Barlek"
        : `Close ${outputs.blockingCount} blocking model item(s) before presentation`,
      nextStepOwner: "budget-analyst",
      nextStepDate: new Date(Date.now() + 2 * 86_400_000),
    },
  });
  await advanceLeadStage({ leadId: lead.leadId, toStage: "underwriting", actor });

  await db.task.create({
    data: {
      taskId: await nextRef("T"),
      title: `Check ${uwId} arithmetic, model version and cost evidence`,
      owner: "budget-analyst",
      dueDate: new Date(Date.now() + 2 * 86_400_000),
      status: "open",
      linkedType: "underwriting",
      linkedId: underwriting.id,
      notes: outputs.guardrails.map((g) => `[${g.severity}] ${g.message}`).join(" ") || "No guardrail triggered.",
      recordClass: lead.recordClass,
    },
  });

  await logActivity({
    actor,
    action: "underwriting.created",
    entityType: "parcel",
    entityId: lead.parcelId,
    summary: `${uwId} on ${lead.parcel.parcelKey}: residual ${outputs.maxRawLandOffer.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    })}, ${outputs.presentable ? "presentable" : `${outputs.blockingCount} blocking item(s)`}.`,
    detail: { guardrails: outputs.guardrails, recommendation: input.recommendation },
  });

  return { underwriting, outputs };
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export async function getUnderwriting(uwId: string): Promise<UnderwritingView | null> {
  const record = await db.underwriting.findUnique({
    where: { uwId },
    include: { parcel: true, opportunity: { include: { lead: true } } },
  });
  if (!record) return null;
  return {
    id: record.id,
    uwId: record.uwId,
    parcelKey: record.parcel.parcelKey,
    parcelId: record.parcelId,
    track: record.track as Track,
    recommendation: record.recommendation,
    presentable: record.presentable,
    inputs: parseJson<UnderwritingInputs>(record.inputsJson, {} as UnderwritingInputs),
    outputs: parseJson<ReturnType<typeof computeUnderwriting>>(record.outputsJson, {} as ReturnType<typeof computeUnderwriting>),
    approvalId: record.approvalId,
    createdAt: record.createdAt,
    leadId: record.opportunity?.leadId ?? null,
  };
}

export async function listUnderwritings() {
  return db.underwriting.findMany({
    include: { parcel: { select: { parcelKey: true, county: true, municipality: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

function blockingCodes(outputs: ReturnType<typeof computeUnderwriting>): string[] {
  return outputs.guardrails.filter((g) => g.severity === "blocking").map((g) => g.code).sort();
}

export async function requestPriceApproval(input: {
  uwId: string;
  price: number;
  terms: string;
  expirationDate?: string;
  speaker: string;
  acknowledgeBlockers?: boolean;
  actor?: string;
}): Promise<{ approvalId: string }> {
  const record = await db.underwriting.findUnique({ where: { uwId: input.uwId }, include: { parcel: true } });
  if (!record) throw new DomainError(`Underwriting ${input.uwId} not found.`);

  const inputs = parseJson<UnderwritingInputs>(record.inputsJson, {} as UnderwritingInputs);
  const outputs = computeUnderwriting(inputs);
  const blockers = blockingCodes(outputs);

  if (blockers.length > 0 && !input.acknowledgeBlockers) {
    throw new DomainError(
      `This packet has ${blockers.length} blocking item(s): ${outputs.guardrails
        .filter((g) => g.severity === "blocking")
        .map((g) => g.message)
        .join(" ")} Acknowledge them explicitly to request a decision.`,
    );
  }
  if (input.price <= 0) throw new DomainError("The recommended price must be greater than zero.");

  const scope = buildPriceScope({
    parcelKey: record.parcel.parcelKey,
    price: input.price,
    terms: input.terms,
    expirationDate: input.expirationDate ?? null,
    speaker: input.speaker,
    blockers,
  });

  const approval = await createApprovalRequest({
    gate: "price_or_terms",
    subjectType: "underwriting",
    subjectId: record.id,
    title: `${record.parcel.parcelKey} — ${input.price.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })} recommended`,
    scope,
    requestedBy: input.actor ?? "land-acquisition-manager",
    recordClass: record.recordClass as "live" | "sample",
  });

  await db.underwriting.update({ where: { uwId: input.uwId }, data: { approvalId: approval.approvalId } });
  await db.lead.updateMany({
    where: { parcelId: record.parcelId },
    data: { nextStep: `J. Barlek decision on ${approval.approvalId}`, nextStepOwner: "J. Barlek" },
  });
  const lead = await db.lead.findFirst({ where: { parcelId: record.parcelId } });
  if (lead?.stage === "underwriting") {
    await advanceLeadStage({
      leadId: lead.leadId,
      toStage: "presented",
      actor: input.actor ?? "land-acquisition-manager",
      note: `Decision requested under ${approval.approvalId}`,
    });
  }

  return approval;
}

export async function markPresented(input: { uwId: string; actor?: string }): Promise<void> {
  const record = await db.underwriting.findUnique({ where: { uwId: input.uwId } });
  if (!record) throw new DomainError(`Underwriting ${input.uwId} not found.`);
  const outputs = computeUnderwriting(parseJson<UnderwritingInputs>(record.inputsJson, {} as UnderwritingInputs));
  if (!outputs.presentable) {
    throw new DomainError(
      `Cannot present ${input.uwId}: ${outputs.blockingCount} blocking item(s). ${outputs.guardrails
        .filter((g) => g.severity === "blocking")
        .map((g) => g.message)
        .join(" ")}`,
    );
  }
  const lead = await db.lead.findFirst({ where: { parcelId: record.parcelId } });
  if (lead) await advanceLeadStage({ leadId: lead.leadId, toStage: "presented", actor: input.actor ?? "land-acquisition-manager" });
  await logActivity({
    actor: input.actor ?? "land-acquisition-manager",
    action: "underwriting.presented",
    entityType: "underwriting",
    entityId: record.id,
    summary: `${input.uwId} presented for a J. Barlek decision.`,
  });
}

export async function createOffer(input: {
  uwId: string;
  price: number;
  terms: string;
  expirationDate?: string;
  speaker: string;
  structure?: string;
  actor?: string;
}): Promise<{ offerId: string }> {
  const record = await db.underwriting.findUnique({ where: { uwId: input.uwId }, include: { parcel: true } });
  if (!record) throw new DomainError(`Underwriting ${input.uwId} not found.`);

  const outputs = computeUnderwriting(parseJson<UnderwritingInputs>(record.inputsJson, {} as UnderwritingInputs));
  const scope = buildPriceScope({
    parcelKey: record.parcel.parcelKey,
    price: input.price,
    terms: input.terms,
    expirationDate: input.expirationDate ?? null,
    speaker: input.speaker,
    blockers: blockingCodes(outputs),
  });

  const actor = input.actor ?? "land-acquisition-manager";
  const gate = await assertGate({
    gate: "price_or_terms",
    subjectType: "underwriting",
    subjectId: record.id,
    scope,
    actor,
  });

  const offerId = await nextRef("OFR");
  const offer = await db.offer.create({
    data: {
      offerId,
      opportunityId: record.opportunityId,
      underwritingId: record.id,
      parcelId: record.parcelId,
      buyerLegalName: "Shadow Solutions",
      sellerLegalName: "Seller of record — authority evidence required",
      price: input.price,
      structure: input.structure ?? "purchase",
      contingencies: input.terms,
      expirationDate: input.expirationDate ? new Date(`${input.expirationDate}T12:00:00`) : null,
      counselReviewStatus: "not_reviewed",
      approvalId: gate.approvalId,
      result: "approved_not_communicated",
    },
  });

  const lead = await db.lead.findFirst({ where: { parcelId: record.parcelId } });
  if (lead) await advanceLeadStage({ leadId: lead.leadId, toStage: "offer_approved", actor });

  await db.task.create({
    data: {
      taskId: await nextRef("T"),
      title: `Confirm seller authority and title indicators for ${record.parcel.parcelKey}`,
      owner: "due-diligence-coordinator",
      dueDate: new Date(Date.now() + 5 * 86_400_000),
      status: "open",
      linkedType: "parcel",
      linkedId: record.parcelId,
      notes: `Offer ${offerId} approved under ${gate.approvalId}; not communicated.`,
      recordClass: record.recordClass,
    },
  });

  return { offerId: offer.offerId };
}
