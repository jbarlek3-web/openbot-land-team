import type { EvidenceLabel, Stage, Track } from "@/types/domain";
import { db } from "@/server/db";
import { logActivity } from "@/server/audit";
import { nextRef } from "@/server/sequence";
import { DomainError } from "@/server/errors";
import { buildParcelKey, normalizeCounty } from "./parcel-key";

export interface CreateParcelInput {
  state: string;
  county: string;
  parcelId: string;
  municipality?: string;
  address?: string;
  track: Track;
  sourceName: string;
  sourceDate: Date;
  ownerLegalName?: string;
  ownerType?: string;
  recordedAcres?: number;
  gisAcres?: number;
  zoningIndication?: string;
  zoningSource?: string;
  accessStatus?: string;
  frontageStatus?: string;
  utilityPath?: string;
  notes?: string;
  recordClass?: "live" | "sample";
}

export async function createParcelWithLead(
  input: CreateParcelInput,
  actor = "J. Barlek",
): Promise<{ parcelKey: string; leadId: string }> {
  const parcelKey = buildParcelKey(input.state, input.county, input.parcelId);
  const existing = await db.parcel.findUnique({ where: { parcelKey }, select: { parcelKey: true } });
  if (existing) {
    throw new DomainError(`Parcel ${parcelKey} already exists. Open the existing record instead of duplicating it.`);
  }

  const state = input.state.trim().toUpperCase().slice(0, 2);
  const markets = await db.market.findMany({ where: { state } });
  const market = markets.find((candidate) => normalizeCounty(candidate.county) === normalizeCounty(input.county));

  const leadRef = await nextRef("L");
  const ownerRef = input.ownerLegalName ? await nextRef("O") : null;
  const taskRef = await nextRef("T");
  const recordClass = input.recordClass ?? "live";

  const result = await db.$transaction(async (tx) => {
    const parcel = await tx.parcel.create({
      data: {
        parcelKey,
        state,
        county: input.county.replace(/\s+County$/i, ""),
        parcelId: input.parcelId.trim(),
        municipality: input.municipality,
        address: input.address,
        marketId: market?.id,
        zoningIndication: input.zoningIndication,
        zoningSource: input.zoningSource,
        recordedAcres: input.recordedAcres,
        gisAcres: input.gisAcres,
        accessStatus: input.accessStatus,
        frontageStatus: input.frontageStatus,
        utilityPath: input.utilityPath,
        notes: input.notes,
        recordClass,
        evidenceLabel: "unverified",
      },
    });

    const owner = ownerRef
      ? await tx.owner.create({
          data: {
            ownerId: ownerRef,
            legalName: input.ownerLegalName!,
            ownerType: input.ownerType ?? "unknown",
            parcelId: parcel.id,
            authorityStatus: "unverified",
            contactPermissionStatus: "unknown",
            sourceName: input.sourceName,
          },
        })
      : null;

    const lead = await tx.lead.create({
      data: {
        leadId: leadRef,
        parcelId: parcel.id,
        marketId: market?.id,
        track: input.track,
        sourceName: input.sourceName,
        sourceDate: input.sourceDate,
        stage: "found",
        ownerId: owner?.id,
        contactPermissionStatus: "unknown",
        evidenceLabel: "unverified",
        recordClass,
        nextStep: "Independent fatal-flaw and track-fit screen",
        nextStepOwner: "site-feasibility-analyst",
        nextStepDate: new Date(Date.now() + 3 * 86_400_000),
      },
    });

    const fields: { field: string; label: EvidenceLabel; note?: string }[] = [
      { field: "parcel identity", label: "unverified", note: `Source: ${input.sourceName}` },
      { field: "track", label: "inference" },
    ];
    if (input.recordedAcres !== undefined) fields.push({ field: "recorded acres", label: "unverified" });
    if (input.gisAcres !== undefined) fields.push({ field: "GIS acres", label: "unverified" });
    if (input.zoningIndication) fields.push({ field: "zoning indication", label: "unverified" });
    if (input.accessStatus) fields.push({ field: "access", label: "unverified" });
    if (input.frontageStatus) fields.push({ field: "frontage", label: "unverified" });
    if (input.utilityPath) fields.push({ field: "utility path", label: "unverified" });

    for (const item of fields) {
      await tx.evidence.create({
        data: {
          entityType: "parcel",
          entityId: parcel.id,
          parcelId: parcel.id,
          field: item.field,
          label: item.label,
          sourceName: input.sourceName,
          sourceDate: input.sourceDate,
          reviewer: actor,
          note: item.note,
        },
      });
    }

    await tx.task.create({
      data: {
        taskId: taskRef,
        title: `Screen ${parcelKey} for fatal flaws and track fit`,
        owner: "site-feasibility-analyst",
        dueDate: new Date(Date.now() + 3 * 86_400_000),
        status: "open",
        linkedType: "lead",
        linkedId: lead.id,
        notes: "Independent screen required before any outreach queue.",
        recordClass,
      },
    });

    return { parcel, lead };
  });

  await logActivity({
    actor,
    action: "parcel.intake",
    entityType: "parcel",
    entityId: result.parcel.id,
    summary: `Intake ${parcelKey} (${input.track.replaceAll("_", " ")}) from ${input.sourceName}.`,
    detail: { leadId: leadRef, recordClass, market: market?.county ?? null },
  });

  return { parcelKey, leadId: leadRef };
}

export async function listParcels(filter: { county?: string; stage?: string; track?: string; query?: string } = {}) {
  const leadFilter =
    filter.stage || filter.track
      ? {
          some: {
            ...(filter.stage ? { stage: filter.stage } : {}),
            ...(filter.track ? { track: filter.track } : {}),
          },
        }
      : undefined;

  return db.parcel.findMany({
    where: {
      county: filter.county || undefined,
      leads: leadFilter,
      OR: filter.query
        ? [
            { parcelKey: { contains: filter.query } },
            { address: { contains: filter.query } },
            { municipality: { contains: filter.query } },
          ]
        : undefined,
    },
    include: {
      leads: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { leadId: true, stage: true, track: true, screenResult: true, qualificationScore: true, recordClass: true },
      },
      owners: { select: { legalName: true, authorityStatus: true }, take: 1 },
      underwritings: { orderBy: { createdAt: "desc" }, take: 1, select: { uwId: true, recommendation: true, presentable: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 300,
  });
}

export async function getParcelDetail(parcelKey: string) {
  const parcel = await db.parcel.findUnique({
    where: { parcelKey },
    include: {
      market: { include: { municipalities: true } },
      owners: { orderBy: { legalName: "asc" } },
      contacts: true,
      leads: {
        orderBy: { createdAt: "desc" },
        include: {
          opportunities: true,
          screenings: { orderBy: { screenedAt: "desc" } },
          qualifications: { orderBy: { scoredAt: "desc" } },
          outreach: { orderBy: { id: "desc" } },
        },
      },
      screenings: { orderBy: { screenedAt: "desc" }, take: 5 },
      qualifications: { orderBy: { scoredAt: "desc" }, take: 5 },
      underwritings: { orderBy: { createdAt: "desc" }, include: { offers: true } },
      offers: { orderBy: { createdAt: "desc" } },
      contracts: { include: { closings: true }, orderBy: { createdAt: "desc" } },
      closings: { orderBy: { id: "desc" } },
      documents: { orderBy: { createdAt: "desc" } },
      evidence: { orderBy: { createdAt: "desc" } },
      sourceRecords: { orderBy: { retrievalDate: "desc" } },
    },
  });

  if (!parcel) return null;

  const leadIds = parcel.leads.map((lead) => lead.id);
  const linkedIds = [parcel.id, ...leadIds, ...parcel.underwritings.map((u) => u.id)];

  const [tasks, approvals, activity] = await Promise.all([
    db.task.findMany({
      where: {
        OR: [
          { linkedType: "parcel", linkedId: parcel.id },
          { linkedType: "lead", linkedId: { in: leadIds } },
        ],
      },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }],
      take: 50,
    }),
    db.approval.findMany({
      where: { subjectId: { in: linkedIds } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.activity.findMany({
      where: { OR: [{ entityType: "parcel", entityId: parcel.id }, { entityType: "lead", entityId: { in: leadIds } }] },
      orderBy: { at: "desc" },
      take: 40,
    }),
  ]);

  return { parcel, tasks, approvals, activity };
}

export type ParcelDetail = NonNullable<Awaited<ReturnType<typeof getParcelDetail>>>;

export async function addEvidence(input: {
  entityType: string;
  entityId: string;
  parcelKey: string;
  field: string;
  label: EvidenceLabel;
  sourceName?: string;
  sourceDate?: Date;
  reviewer?: string;
  note?: string;
}): Promise<void> {
  const parcel = await db.parcel.findUnique({ where: { parcelKey: input.parcelKey }, select: { id: true } });
  if (!parcel) throw new DomainError(`Parcel ${input.parcelKey} not found.`);
  if (input.label === "verified" && (!input.sourceName || !input.sourceDate)) {
    throw new DomainError("Verified evidence needs a named source and a source date.");
  }
  await db.evidence.create({
    data: {
      entityType: input.entityType,
      entityId: input.entityId,
      parcelId: parcel.id,
      field: input.field,
      label: input.label,
      sourceName: input.sourceName,
      sourceDate: input.sourceDate,
      reviewer: input.reviewer ?? "J. Barlek",
      note: input.note,
    },
  });
  await logActivity({
    actor: input.reviewer ?? "J. Barlek",
    action: "evidence.added",
    entityType: "parcel",
    entityId: parcel.id,
    summary: `${input.field} labelled ${input.label.replaceAll("_", " ")}.`,
    detail: { label: input.label, sourceName: input.sourceName },
  });
}

const ALLOWED_TRANSITIONS: Record<Stage, Stage[]> = {
  found: ["screened", "hold", "pass", "lost"],
  screened: ["outreach_approved", "hold", "pass", "lost"],
  hold: ["screened", "pass", "lost"],
  pass: ["found", "lost"],
  outreach_approved: ["contacted", "hold", "pass", "lost"],
  contacted: ["responded", "hold", "pass", "lost"],
  responded: ["qualified", "hold", "pass", "lost"],
  qualified: ["underwriting", "hold", "pass", "lost"],
  underwriting: ["presented", "hold", "pass", "lost"],
  presented: ["offer_approved", "hold", "pass", "lost"],
  offer_approved: ["under_contract", "hold", "pass", "lost"],
  under_contract: ["feasibility", "closed", "lost"],
  feasibility: ["entitlement", "hold", "lost"],
  entitlement: ["construction", "hold", "lost"],
  construction: ["disposition", "hold", "lost"],
  disposition: ["closed", "lost"],
  closed: [],
  lost: ["found"],
};

export async function advanceLeadStage(input: {
  leadId: string;
  toStage: Stage;
  actor?: string;
  note?: string;
}): Promise<void> {
  const lead = await db.lead.findUnique({ where: { leadId: input.leadId }, include: { parcel: true } });
  if (!lead) throw new DomainError(`Lead ${input.leadId} not found.`);
  const from = lead.stage as Stage;
  if (from === input.toStage) return;
  if (!ALLOWED_TRANSITIONS[from].includes(input.toStage)) {
    throw new DomainError(`Cannot move ${input.leadId} from ${from} to ${input.toStage}.`);
  }
  if (input.toStage === "outreach_approved") {
    const approved = await db.approval.findFirst({
      where: {
        gate: "outreach_campaign",
        subjectType: "lead",
        subjectId: lead.id,
        status: { in: ["approved", "approved_with_conditions"] },
      },
      orderBy: { createdAt: "desc" },
    });
    if (!approved || (approved.expiresAt && approved.expiresAt.getTime() < Date.now())) {
      throw new DomainError("An approved outreach campaign gate is required before this stage.");
    }
  }
  if (input.toStage === "offer_approved") {
    const underwritingIds = (
      await db.underwriting.findMany({ where: { parcelId: lead.parcel.id }, select: { id: true } })
    ).map((u) => u.id);
    const approved = await db.approval.findFirst({
      where: {
        gate: "price_or_terms",
        subjectType: { in: ["underwriting", "parcel"] },
        subjectId: { in: [lead.parcel.id, ...underwritingIds] },
        status: { in: ["approved", "approved_with_conditions"] },
      },
      orderBy: { createdAt: "desc" },
    });
    if (!approved) throw new DomainError("An approved price-or-terms gate is required before an offer stage.");
  }

  await db.lead.update({
    where: { leadId: input.leadId },
    data: { stage: input.toStage, nextStep: input.note ?? lead.nextStep },
  });
  await logActivity({
    actor: input.actor ?? "J. Barlek",
    action: "lead.stage_changed",
    entityType: "lead",
    entityId: lead.id,
    summary: `${input.leadId} moved ${from} → ${input.toStage}.`,
    detail: { from, to: input.toStage, note: input.note },
  });
}

/** Stages a lead may move to next, from the single transition map above. */
export function allowedNextStages(stage: Stage): Stage[] {
  return ALLOWED_TRANSITIONS[stage];
}
