import { db } from "@/server/db";
import { nextRef } from "@/server/sequence";
import { logActivity } from "@/server/audit";
import { createParcelWithLead } from "@/features/parcels/parcels.service";
import { saveScreening } from "@/features/screening/screening.service";
import { saveQualification } from "@/features/qualification/qualification.service";
import { FATAL_FLAWS, TRACK_FIT_CRITERIA, type ScreenCheck } from "@/features/screening/screening";
import { SCORECARD } from "@/features/qualification/qualification";
import { createUnderwriting, createOffer, requestPriceApproval } from "@/features/underwriting/underwriting.service";
import { decideApproval } from "@/features/approvals/approvals.service";
import { defaultInputs, type UnderwritingInputs } from "@/features/underwriting/underwriting";

const SAMPLE_PARCEL_KEY = "PA-DAUPHIN-SAMPLE-0001";
const SAMPLE_SOURCE = "SAMPLE RECORD — fictional, internal workflow test";

export interface SampleWorkflowResult {
  parcelKey: string;
  leadId: string;
  uwId: string;
  approvalId: string;
  offerId: string;
  presentable: boolean;
  blockers: string[];
  handoffTaskId: string;
}

async function resetSampleRecord(): Promise<void> {
  const existing = await db.parcel.findUnique({
    where: { parcelKey: SAMPLE_PARCEL_KEY },
    include: { leads: { select: { id: true } }, underwritings: { select: { id: true } } },
  });
  if (!existing) return;

  const ids = [existing.id, ...existing.leads.map((l) => l.id), ...existing.underwritings.map((u) => u.id)];
  await db.task.deleteMany({ where: { linkedId: { in: ids } } });
  await db.approval.deleteMany({ where: { subjectId: { in: ids } } });
  await db.parcel.delete({ where: { id: existing.id } });
}

function sampleInputs(): UnderwritingInputs {
  const inputs = defaultInputs("luxury_residential");
  inputs.products = [
    {
      id: "p1",
      productClass: "custom_estate",
      lotCount: 24,
      avgSellingPrice: 1_250_000,
      finishedLotRatio: 0.19,
      evidenceLabel: "working_assumption",
    },
  ];
  inputs.hardCosts = [
    { id: "h1", key: "earthwork", label: "Earthwork and grading", amount: 900_000, evidenceLabel: "unverified" },
    { id: "h2", key: "roads", label: "Roads and access", amount: 600_000, evidenceLabel: "unverified" },
    { id: "h3", key: "utilities", label: "Well, septic and electric", amount: 750_000, evidenceLabel: "unverified" },
    { id: "h4", key: "stormwater", label: "Stormwater and erosion control", amount: 350_000, evidenceLabel: "unverified" },
    { id: "h5", key: "pennDOT", label: "PennDOT HOP and traffic mitigation", amount: 0, evidenceLabel: "unverified" },
  ];
  inputs.softCosts = [
    { id: "s1", key: "engineering", label: "Engineering and survey", amount: 250_000, evidenceLabel: "indicated" },
    { id: "s2", key: "municipal", label: "Municipal fees and zoning counsel", amount: 150_000, evidenceLabel: "unverified" },
    { id: "s3", key: "carry", label: "Taxes, insurance and interest carry", amount: 200_000, evidenceLabel: "unverified" },
  ];
  return inputs;
}

export async function runSampleWorkflow(actor = "J. Barlek"): Promise<SampleWorkflowResult> {
  await resetSampleRecord();

  const { parcelKey, leadId } = await createParcelWithLead(
    {
      state: "PA",
      county: "Dauphin",
      parcelId: "SAMPLE-0001",
      municipality: "Derry Township",
      address: "Sample Tract — fictional property used only to test the workflow",
      track: "luxury_residential",
      sourceName: SAMPLE_SOURCE,
      sourceDate: new Date(),
      ownerLegalName: "SAMPLE OWNER (fictional)",
      ownerType: "individual",
      recordedAcres: 42,
      gisAcres: 41.5,
      zoningIndication: "Agricultural-Residential (sample)",
      zoningSource: "Sample source — not a real ordinance citation",
      accessStatus: "Sample: frontage on a public road",
      utilityPath: "Sample: private well and perc-approved septic assumed",
      notes: "Fictional sample record. Excluded from outreach queues. Do not use externally.",
      recordClass: "sample",
    },
    actor,
  );

  const fatalFlaws: ScreenCheck[] = FATAL_FLAWS.map((check) => ({
    key: check.key,
    label: check.label,
    status: "clear",
    note: "Sample screen — fictional.",
  }));
  const trackFit: ScreenCheck[] = TRACK_FIT_CRITERIA.luxury_residential.map((check) => ({
    key: check.key,
    label: check.label,
    status: "clear",
    note: "Sample screen — fictional.",
  }));
  await saveScreening({ leadId, fatalFlaws, trackFit, actor: "site-feasibility-analyst" });

  const met = SCORECARD.flatMap((category) => category.criteria.map((criterion) => criterion.key)).filter(
    (key) => key !== "exit_verification" && key !== "public_utility",
  );
  await saveQualification({
    leadId,
    entries: met.map((criterionKey) => ({ criterionKey, status: "met" as const })),
    actor: "land-acquisition-manager",
  });

  const { underwriting, outputs } = await createUnderwriting({
    leadId,
    inputs: sampleInputs(),
    recommendation: "hold",
    actor: "land-acquisition-manager",
  });

  const approval = await requestPriceApproval({
    uwId: underwriting.uwId,
    price: 500_000,
    terms:
      "Sample terms only: 60-day feasibility period, 5% deposit, title and survey contingencies, seller authority evidence required.",
    expirationDate: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
    speaker: "J. Barlek",
    acknowledgeBlockers: true,
    actor: "land-acquisition-manager",
  });

  await decideApproval({
    approvalId: approval.approvalId,
    decision: "approved_with_conditions",
    conditions:
      "Sample record only. Blocking model inputs remain open; this approval is not a price opinion and cannot be used externally.",
    expiresAt: new Date(Date.now() + 30 * 86_400_000),
    approver: actor,
  });

  const offer = await createOffer({
    uwId: underwriting.uwId,
    price: 500_000,
    terms:
      "Sample terms only: 60-day feasibility period, 5% deposit, title and survey contingencies, seller authority evidence required.",
    expirationDate: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10),
    speaker: "J. Barlek",
    structure: "purchase",
    actor,
  });

  const handoffTaskId = await nextRef("T");
  await db.task.create({
    data: {
      taskId: handoffTaskId,
      title: `Handoff ${underwriting.uwId} sample packet to the Feasibility Manager`,
      owner: "feasibility-manager",
      dueDate: new Date(Date.now() + 5 * 86_400_000),
      status: "open",
      linkedType: "parcel",
      linkedId: underwriting.parcelId,
      notes: "Sample workflow handoff. No owner, broker or Mission Land contact occurred.",
      recordClass: "sample",
    },
  });

  await logActivity({
    actor,
    action: "workflow.sample_completed",
    entityType: "parcel",
    entityId: underwriting.parcelId,
    summary: `Sample workflow completed for ${parcelKey}: ${underwriting.uwId} → ${approval.approvalId} → ${offer.offerId}.`,
    detail: { blockers: outputs.guardrails.filter((g) => g.severity === "blocking").map((g) => g.code) },
  });

  return {
    parcelKey,
    leadId,
    uwId: underwriting.uwId,
    approvalId: approval.approvalId,
    offerId: offer.offerId,
    presentable: outputs.presentable,
    blockers: outputs.guardrails.filter((g) => g.severity === "blocking").map((g) => g.code),
    handoffTaskId,
  };
}
