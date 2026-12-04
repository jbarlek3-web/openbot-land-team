import { db } from "@/server/db";
import { logActivity } from "@/server/audit";
import { nextRef } from "@/server/sequence";
import { DomainError } from "@/server/errors";
import { assertGate, createApprovalRequest } from "@/features/approvals/approvals.service";
import { buildOutreachScope } from "@/features/approvals/scopes";
import { advanceLeadStage } from "@/features/parcels/parcels.service";
import type { Channel } from "@/types/domain";

interface OutreachTarget {
  lead: NonNullable<Awaited<ReturnType<typeof loadLead>>>;
}

async function loadLead(leadId: string) {
  return db.lead.findUnique({
    where: { leadId },
    include: { parcel: true, owner: true },
  });
}

async function loadTarget(leadId: string): Promise<OutreachTarget> {
  const lead = await loadLead(leadId);
  if (!lead) throw new DomainError(`Lead ${leadId} not found.`);
  return { lead };
}

async function assertContactable(lead: Awaited<ReturnType<typeof loadLead>>): Promise<void> {
  if (!lead) throw new DomainError("Lead not found.");
  if (lead.parcel.recordClass === "sample" || lead.recordClass === "sample") {
    throw new DomainError("Sample records cannot be queued or contacted. Create a live record first.");
  }
  if (lead.owner?.contactPermissionStatus === "do_not_contact" || lead.owner?.suppressionStatus === "suppressed") {
    throw new DomainError("Owner of record is suppressed. No outreach may be prepared.");
  }
  const suppression = await db.suppression.findFirst({
    where: {
      OR: [
        { parcelKey: lead.parcel.parcelKey },
        ...(lead.owner ? [{ personName: lead.owner.legalName }] : []),
      ],
    },
  });
  if (suppression) {
    throw new DomainError(`Suppression ${suppression.suppressionId} covers this parcel or person. Contact is blocked.`);
  }
}

export async function requestOutreachApproval(input: {
  leadId: string;
  campaignId: string;
  channel: Channel;
  copyVersion: string;
  senderIdentity: string;
  contactId?: string;
  actor?: string;
}): Promise<{ approvalId: string }> {
  const { lead } = await loadTarget(input.leadId);
  await assertContactable(lead);

  const scope = buildOutreachScope({
    campaignId: input.campaignId,
    channel: input.channel,
    copyVersion: input.copyVersion,
    senderIdentity: input.senderIdentity,
    parcelKey: lead.parcel.parcelKey,
    contactId: input.contactId ?? null,
  });

  return createApprovalRequest({
    gate: "outreach_campaign",
    subjectType: "lead",
    subjectId: lead.id,
    title: `${lead.parcel.parcelKey} — ${input.channel} outreach (${input.campaignId})`,
    scope,
    requestedBy: input.actor ?? "land-acquisition-manager",
    recordClass: lead.recordClass as "live" | "sample",
  });
}

export async function recordOutreach(input: {
  leadId: string;
  campaignId: string;
  channel: Channel;
  copyVersion: string;
  senderIdentity: string;
  contactId?: string;
  actor?: string;
}): Promise<{ outreachId: string }> {
  const { lead } = await loadTarget(input.leadId);
  await assertContactable(lead);

  const scope = buildOutreachScope({
    campaignId: input.campaignId,
    channel: input.channel,
    copyVersion: input.copyVersion,
    senderIdentity: input.senderIdentity,
    parcelKey: lead.parcel.parcelKey,
    contactId: input.contactId ?? null,
  });

  const actor = input.actor ?? "land-acquisition-manager";
  const gate = await assertGate({
    gate: "outreach_campaign",
    subjectType: "lead",
    subjectId: lead.id,
    scope,
    actor,
  });

  const outreachId = await nextRef("OUT");
  const outreach = await db.outreach.create({
    data: {
      outreachId,
      campaignId: input.campaignId,
      leadId: lead.id,
      parcelId: lead.parcelId,
      contactId: input.contactId,
      ownerId: lead.ownerId,
      channel: input.channel,
      copyVersion: input.copyVersion,
      senderIdentity: input.senderIdentity,
      approvalId: gate.approvalId,
      suppressionCheckedAt: new Date(),
      deliveryStatus: "queued",
      nextStep: "Send only under the approved copy and log the result the same day",
      nextStepOwner: actor,
      recordClass: lead.recordClass,
    },
  });

  await logActivity({
    actor,
    action: "outreach.queued",
    entityType: "lead",
    entityId: lead.id,
    summary: `${outreachId} queued for ${lead.parcel.parcelKey} under ${gate.approvalId}.`,
    gate: "outreach_campaign",
    result: "permitted",
  });

  return { outreachId: outreach.outreachId };
}

export async function markOutreachSent(input: { outreachId: string; actor?: string }): Promise<void> {
  const outreach = await db.outreach.findUnique({ where: { outreachId: input.outreachId } });
  if (!outreach) throw new DomainError(`Outreach ${input.outreachId} not found.`);
  if (outreach.deliveryStatus === "sent") throw new DomainError("Outreach is already recorded as sent.");
  if (!outreach.leadId) throw new DomainError("Outreach is not linked to a lead.");
  const lead = await db.lead.findUnique({ where: { id: outreach.leadId } });
  if (!lead) throw new DomainError("Outreach is not linked to a lead.");

  await db.outreach.update({
    where: { outreachId: input.outreachId },
    data: { deliveryStatus: "sent", sentAt: new Date(), responseStatus: "awaiting" },
  });

  if (lead.stage === "outreach_approved") {
    await advanceLeadStage({ leadId: lead.leadId, toStage: "contacted", actor: input.actor ?? "land-acquisition-manager" });
  }

  await logActivity({
    actor: input.actor ?? "land-acquisition-manager",
    action: "outreach.sent",
    entityType: "lead",
    entityId: lead.id,
    summary: `${input.outreachId} sent on ${outreach.channel}.`,
    gate: "outreach_campaign",
    result: "permitted",
  });
}

export async function listOutreach() {
  return db.outreach.findMany({
    include: { parcel: { select: { parcelKey: true } }, lead: { select: { leadId: true, stage: true } } },
    orderBy: { id: "desc" },
    take: 100,
  });
}
