import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "file:./test-workflow.db";

const { runSampleWorkflow } = await import("./sample-workflow");
const { db } = await import("./db");
const { createParcelWithLead, advanceLeadStage } = await import("@/features/parcels/parcels.service");
const { requestOutreachApproval, recordOutreach, markOutreachSent } = await import("@/features/outreach/outreach.service");
const { decideApproval } = await import("@/features/approvals/approvals.service");
const { GateError } = await import("@/features/approvals/gates");

beforeAll(() => {
  execSync("npx prisma db push --skip-generate --force-reset", {
    env: { ...process.env, DATABASE_URL: "file:./test-workflow.db" },
    stdio: "pipe",
  });
});

describe("sample workflow", () => {
  it("runs intake, screening, scoring, underwriting, approval and handoff without contact", async () => {
    const result = await runSampleWorkflow();

    expect(result.parcelKey).toBe("PA-DAUPHIN-SAMPLE-0001");
    expect(result.presentable).toBe(false);
    expect(result.blockers).toContain("unverified_inputs");

    const parcel = await db.parcel.findUnique({ where: { parcelKey: result.parcelKey }, include: { leads: true } });
    expect(parcel?.recordClass).toBe("sample");
    expect(parcel?.leads[0]?.stage).toBe("offer_approved");
    expect(parcel?.leads[0]?.qualificationScore).toBe(85);

    const approval = await db.approval.findUnique({ where: { approvalId: result.approvalId } });
    expect(approval?.status).toBe("approved_with_conditions");
    expect(approval?.conditions).toMatch(/Sample record only/);

    const offer = await db.offer.findUnique({ where: { offerId: result.offerId } });
    expect(offer?.result).toBe("approved_not_communicated");
    expect(offer?.approvalId).toBe(result.approvalId);

    const handoff = await db.task.findUnique({ where: { taskId: result.handoffTaskId } });
    expect(handoff?.owner).toBe("feasibility-manager");
  });

  it("refuses to contact a sample record even with an approval", async () => {
    const result = await runSampleWorkflow();
    await expect(
      requestOutreachApproval({
        leadId: result.leadId,
        campaignId: "SAMPLE-CAMPAIGN",
        channel: "letter",
        copyVersion: "v1",
        senderIdentity: "J. Barlek, Shadow Solutions",
      }),
    ).rejects.toThrow(/Sample records cannot be queued or contacted/);
  });
});

describe("outreach gate on a live record", () => {
  it("refuses outreach before approval, refuses changed copy after approval, and permits the exact approved action", async () => {
    const { leadId } = await createParcelWithLead({
      state: "PA",
      county: "Perry",
      parcelId: "TEST-0001",
      municipality: "Centre Township",
      track: "rural_residential",
      sourceName: "Integration test source",
      sourceDate: new Date(),
      ownerLegalName: "TEST OWNER",
      recordedAcres: 60,
      notes: "Integration test record.",
    });

    const request = {
      leadId,
      campaignId: "TEST-CAMPAIGN",
      channel: "letter" as const,
      copyVersion: "owner-letter-v1",
      senderIdentity: "J. Barlek, Shadow Solutions",
    };

    await expect(recordOutreach(request)).rejects.toBeInstanceOf(GateError);

    const approval = await requestOutreachApproval(request);
    await decideApproval({
      approvalId: approval.approvalId,
      decision: "approved",
      expiresAt: new Date(Date.now() + 7 * 86_400_000),
    });

    await expect(
      recordOutreach({
        leadId,
        campaignId: "TEST-CAMPAIGN",
        channel: "letter",
        copyVersion: "owner-letter-v2",
        senderIdentity: "J. Barlek, Shadow Solutions",
      }),
    ).rejects.toBeInstanceOf(GateError);

    await advanceLeadStage({ leadId, toStage: "screened" });
    await advanceLeadStage({ leadId, toStage: "outreach_approved" });
    const outreach = await recordOutreach(request);
    await markOutreachSent({ outreachId: outreach.outreachId });

    const lead = await db.lead.findUnique({ where: { leadId } });
    expect(lead?.stage).toBe("contacted");

    const refused = await db.activity.findFirst({
      where: { gate: "outreach_campaign", result: "refused", entityId: lead!.id },
    });
    expect(refused).not.toBeNull();
  });
});
