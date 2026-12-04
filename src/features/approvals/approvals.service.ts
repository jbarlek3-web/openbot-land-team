import type { Approval } from "@prisma/client";
import { db } from "@/server/db";
import { logActivity } from "@/server/audit";
import { nextRef } from "@/server/sequence";
import { DomainError } from "@/server/errors";
import { checkApproval, GateError, hashScope, type ApprovalRecord } from "./gates";
import type { ApprovalStatus, Gate } from "@/types/domain";

export interface ApprovalScope {
  [key: string]: unknown;
}

export interface CreateApprovalInput {
  gate: Gate;
  subjectType: string;
  subjectId: string;
  title: string;
  scope: ApprovalScope;
  requestedBy: string;
  recordClass?: "live" | "sample";
  status?: "draft" | "pending";
}

export async function createApprovalRequest(input: CreateApprovalInput): Promise<{ approvalId: string; id: string }> {
  const approvalId = await nextRef("APR");
  const record = await db.approval.create({
    data: {
      approvalId,
      gate: input.gate,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      title: input.title,
      scopeJson: JSON.stringify(input.scope),
      scopeHash: hashScope(input.scope),
      status: input.status ?? "pending",
      requestedBy: input.requestedBy,
      recordClass: input.recordClass ?? "live",
    },
  });

  await logActivity({
    actor: input.requestedBy,
    action: "approval.requested",
    entityType: input.subjectType,
    entityId: input.subjectId,
    summary: `${input.gate} approval requested: ${input.title}`,
    detail: { approvalId, scope: input.scope },
    gate: input.gate,
    result: "info",
  });

  return { approvalId, id: record.id };
}

export async function decideApproval(input: {
  approvalId: string;
  decision: "approved" | "approved_with_conditions" | "rejected";
  conditions?: string;
  expiresAt?: Date;
  approver?: string;
}): Promise<Approval> {
  const approval = await db.approval.findUnique({ where: { approvalId: input.approvalId } });
  if (!approval) throw new DomainError(`Approval ${input.approvalId} not found.`);
  if (approval.status !== "pending" && approval.status !== "draft") {
    throw new DomainError(`Approval ${input.approvalId} is already ${approval.status}.`);
  }
  if (input.decision === "approved_with_conditions" && !input.conditions?.trim()) {
    throw new DomainError("Conditions are required for an approval with conditions.");
  }

  const updated = await db.approval.update({
    where: { approvalId: input.approvalId },
    data: {
      status: input.decision,
      decidedAt: new Date(),
      conditions: input.conditions?.trim() || null,
      expiresAt: input.expiresAt ?? null,
      approver: input.approver ?? "J. Barlek",
    },
  });

  await logActivity({
    actor: updated.approver,
    action: `approval.${input.decision}`,
    entityType: updated.subjectType,
    entityId: updated.subjectId,
    summary: `${updated.gate} ${input.decision.replaceAll("_", " ")}: ${updated.title}`,
    detail: { approvalId: updated.approvalId, conditions: updated.conditions, expiresAt: updated.expiresAt },
    gate: updated.gate,
    result: "permitted",
  });

  return updated;
}

export async function assertGate(input: {
  gate: Gate;
  subjectType: string;
  subjectId: string;
  scope: ApprovalScope;
  actor: string;
}): Promise<{ approvalId: string }> {
  const scopeHash = hashScope(input.scope);
  const approval = await db.approval.findFirst({
    where: { gate: input.gate, subjectType: input.subjectType, subjectId: input.subjectId },
    orderBy: { createdAt: "desc" },
  });

  const check = checkApproval(approval as ApprovalRecord | null, {
    gate: input.gate,
    subjectType: input.subjectType,
    subjectId: input.subjectId,
    scopeHash,
  });

  await logActivity({
    actor: input.actor,
    action: check.ok ? "gate.permitted" : "gate.refused",
    entityType: input.subjectType,
    entityId: input.subjectId,
    summary: check.ok
      ? `${input.gate} gate permitted under ${approval?.approvalId}.`
      : `${input.gate} gate refused: ${check.reason}`,
    detail: { scope: input.scope, approvalId: approval?.approvalId, reason: check.reason },
    gate: input.gate,
    result: check.ok ? "permitted" : "refused",
  });

  if (!check.ok) {
    throw new GateError(check.reason ?? "Gate refused.", input.gate, input.subjectType, input.subjectId);
  }

  return { approvalId: approval!.approvalId };
}

/** Status/expiry check without hash matching — used for stage guards, never for an external action. */
export async function hasUsableApproval(input: {
  gate: Gate;
  subjectType: string;
  subjectId: string;
}): Promise<boolean> {
  const approval = await db.approval.findFirst({
    where: { gate: input.gate, subjectType: input.subjectType, subjectId: input.subjectId },
    orderBy: { createdAt: "desc" },
  });
  if (!approval) return false;
  const usable =
    (approval.status === "approved" || approval.status === "approved_with_conditions") &&
    (!approval.expiresAt || approval.expiresAt.getTime() > Date.now());
  return usable;
}

export interface ApprovalView {
  id: string;
  approvalId: string;
  gate: string;
  subjectType: string;
  subjectId: string;
  title: string;
  scope: ApprovalScope;
  status: ApprovalStatus;
  requestedBy: string;
  approver: string;
  decidedAt: Date | null;
  expiresAt: Date | null;
  conditions: string | null;
  recordClass: string;
  createdAt: Date;
  /** Human reference of the subject (UW-0001, L-0001, parcel key) and where to open it. */
  subjectRef: string | null;
  subjectHref: string | null;
}

function toView(record: Approval): ApprovalView {
  let scope: ApprovalScope = {};
  try {
    scope = JSON.parse(record.scopeJson) as ApprovalScope;
  } catch {
    scope = { unparsed: record.scopeJson };
  }
  return {
    id: record.id,
    approvalId: record.approvalId,
    gate: record.gate,
    subjectType: record.subjectType,
    subjectId: record.subjectId,
    title: record.title,
    scope,
    status: record.status as ApprovalStatus,
    requestedBy: record.requestedBy,
    approver: record.approver,
    decidedAt: record.decidedAt,
    expiresAt: record.expiresAt,
    conditions: record.conditions,
    recordClass: record.recordClass,
    createdAt: record.createdAt,
    subjectRef: null,
    subjectHref: null,
  };
}

async function withSubjectRefs(views: ApprovalView[]): Promise<ApprovalView[]> {
  const idsByType = new Map<string, Set<string>>();
  for (const view of views) {
    const set = idsByType.get(view.subjectType) ?? new Set<string>();
    set.add(view.subjectId);
    idsByType.set(view.subjectType, set);
  }
  const links = new Map<string, { ref: string; href: string }>();

  const underwritingIds = [...(idsByType.get("underwriting") ?? [])];
  const leadIds = [...(idsByType.get("lead") ?? [])];
  const parcelIds = [...(idsByType.get("parcel") ?? [])];

  const [underwritings, leads, parcels] = await Promise.all([
    underwritingIds.length
      ? db.underwriting.findMany({ where: { id: { in: underwritingIds } }, select: { id: true, uwId: true } })
      : Promise.resolve([]),
    leadIds.length ? db.lead.findMany({ where: { id: { in: leadIds } }, select: { id: true, leadId: true, parcelId: true } }) : Promise.resolve([]),
    parcelIds.length
      ? db.parcel.findMany({ where: { id: { in: parcelIds } }, select: { id: true, parcelKey: true } })
      : Promise.resolve([]),
  ]);

  for (const record of underwritings) links.set(record.id, { ref: record.uwId, href: `/underwriting/${record.uwId}` });
  for (const record of parcels) links.set(record.id, { ref: record.parcelKey, href: `/parcels/${record.parcelKey}` });
  for (const record of leads) {
    const parcel = parcels.find((candidate) => candidate.id === record.parcelId);
    if (parcel) links.set(record.id, { ref: record.leadId, href: `/parcels/${parcel.parcelKey}` });
  }

  return views.map((view) => ({ ...view, subjectRef: links.get(view.subjectId)?.ref ?? null, subjectHref: links.get(view.subjectId)?.href ?? null }));
}

export async function listApprovals(filter: { status?: ApprovalStatus } = {}): Promise<ApprovalView[]> {
  const records = await db.approval.findMany({
    where: filter.status ? { status: filter.status } : undefined,
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
  });
  return withSubjectRefs(records.map(toView));
}

export async function getApproval(approvalId: string): Promise<ApprovalView | null> {
  const record = await db.approval.findUnique({ where: { approvalId } });
  if (!record) return null;
  const [view] = await withSubjectRefs([toView(record)]);
  return view ?? null;
}

export async function pendingApprovalCount(): Promise<number> {
  return db.approval.count({ where: { status: "pending" } });
}
