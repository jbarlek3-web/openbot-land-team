import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { EVIDENCE_LABELS, STAGES, TRACKS } from "@/types/domain";
import {
  addEvidence,
  advanceLeadStage,
  allowedNextStages,
  createParcelWithLead,
  getParcelDetail,
  listParcels,
} from "@/features/parcels/parcels.service";
import { listBatches, promoteBatch, stageCsvImport } from "@/features/intake/intake.service";
import { db } from "@/server/db";

/**
 * Every mutation runs through the same services the UI uses, so stage
 * transition rules, evidence requirements and approval gates apply unchanged.
 * The actor string keeps MCP writes distinguishable in the audit log.
 */
export const MCP_ACTOR = "Muse (MCP)";

function json(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected error";
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

async function run<T>(work: () => Promise<T>) {
  try {
    return json(await work());
  } catch (error) {
    return failure(error);
  }
}

export function buildMcpServer(): McpServer {
  const server = new McpServer(
    { name: "shadow-solutions-os", version: "1.0.0" },
    {
      instructions:
        "Operate the Shadow Solutions land sourcing database. Records are real business data: never invent owners, prices or sources, and label unknown values unverified. Stage moves obey the app's transition map; outreach and offer stages stay blocked until J. Barlek approves the matching gate in the app. External contact, pricing, signing and spending are not tools here.",
    },
  );

  server.registerTool(
    "list_leads",
    {
      title: "List leads",
      description: "List parcels with their lead, stage, track, owner and underwriting reference. Optional filters.",
      inputSchema: {
        county: z.string().optional().describe("County name, for example Dauphin"),
        stage: z.enum(STAGES).optional(),
        track: z.enum(TRACKS).optional(),
        query: z.string().optional().describe("Parcel key, address or municipality text"),
      },
    },
    (args) => run(() => listParcels(args)),
  );

  server.registerTool(
    "get_lead",
    {
      title: "Get lead",
      description: "Read one parcel with its leads, evidence, approvals, tasks and underwriting packets.",
      inputSchema: {
        parcelKey: z.string().min(1).describe("Parcel key, for example PA-DAUPHIN-0001"),
      },
    },
    (args) => run(() => getParcelDetail(args.parcelKey)),
  );

  server.registerTool(
    "create_lead",
    {
      title: "Create lead",
      description:
        "Create a parcel and its first lead at stage found. A named source and source date are required; evidence starts unverified.",
      inputSchema: {
        state: z.string().length(2).describe("Two-letter state code"),
        county: z.string().min(1),
        parcelId: z.string().min(1).describe("Assessor parcel number"),
        track: z.enum(TRACKS),
        sourceName: z.string().min(1).describe("Where the parcel record came from"),
        sourceDate: z.string().min(1).describe("ISO date the source was published or pulled, for example 2026-12-04"),
        municipality: z.string().optional(),
        address: z.string().optional(),
        ownerLegalName: z.string().optional(),
        ownerType: z.string().optional(),
        recordedAcres: z.number().positive().optional(),
        gisAcres: z.number().positive().optional(),
        zoningIndication: z.string().optional(),
        zoningSource: z.string().optional(),
        accessStatus: z.string().optional(),
        frontageStatus: z.string().optional(),
        utilityPath: z.string().optional(),
        notes: z.string().optional(),
        recordClass: z.enum(["live", "sample"]).optional(),
      },
    },
    (args) =>
      run(async () => {
        const sourceDate = new Date(args.sourceDate);
        if (Number.isNaN(sourceDate.getTime())) throw new Error("sourceDate must be a valid ISO date.");
        const created = await createParcelWithLead({ ...args, sourceDate }, MCP_ACTOR);
        return { ...created, nextStages: allowedNextStages("found") };
      }),
  );

  server.registerTool(
    "advance_lead_stage",
    {
      title: "Advance lead stage",
      description:
        "Move a lead to another stage. The app's transition map and approval gates are enforced; a blocked move returns the reason.",
      inputSchema: {
        leadId: z.string().min(1).describe("Lead reference, for example L-0001"),
        toStage: z.enum(STAGES),
        note: z.string().optional().describe("Next step recorded on the lead"),
      },
    },
    (args) =>
      run(async () => {
        await advanceLeadStage({ leadId: args.leadId, toStage: args.toStage, note: args.note, actor: MCP_ACTOR });
        return { leadId: args.leadId, stage: args.toStage, nextStages: allowedNextStages(args.toStage) };
      }),
  );

  server.registerTool(
    "add_evidence",
    {
      title: "Add evidence",
      description:
        "Attach an evidence label to a parcel field. A verified label requires a named source and source date.",
      inputSchema: {
        parcelKey: z.string().min(1),
        entityType: z.string().min(1).describe("Record type, for example parcel, owner, underwriting"),
        entityId: z.string().min(1).describe("Internal id of that record"),
        field: z.string().min(1).describe("Field the evidence supports, for example recordedAcres"),
        label: z.enum(EVIDENCE_LABELS),
        sourceName: z.string().optional(),
        sourceDate: z.string().optional().describe("ISO date"),
        reviewer: z.string().optional(),
        note: z.string().optional(),
      },
    },
    (args) =>
      run(async () => {
        const sourceDate = args.sourceDate ? new Date(args.sourceDate) : undefined;
        if (sourceDate && Number.isNaN(sourceDate.getTime())) throw new Error("sourceDate must be a valid ISO date.");
        await addEvidence({ ...args, sourceDate, reviewer: args.reviewer ?? MCP_ACTOR });
        return { parcelKey: args.parcelKey, field: args.field, label: args.label };
      }),
  );

  server.registerTool(
    "import_leads",
    {
      title: "Import leads from CSV",
      description:
        "Stage a CSV against one of the app's import templates and optionally promote it. Promotion creates parcels and leads through the normal intake service.",
      inputSchema: {
        templateKey: z.string().min(1).describe("Template key, for example parcels"),
        fileName: z.string().min(1),
        text: z.string().min(1).describe("Full CSV text including the header row"),
        promote: z.boolean().optional().describe("Promote immediately after staging; defaults to false"),
      },
    },
    (args) =>
      run(async () => {
        const batch = await stageCsvImport({
          templateKey: args.templateKey,
          fileName: args.fileName,
          text: args.text,
          actor: MCP_ACTOR,
        });
        const promotion = args.promote ? await promoteBatch(batch.batchId, MCP_ACTOR) : null;
        return { batch, promotion };
      }),
  );

  server.registerTool(
    "list_import_batches",
    { title: "List import batches", description: "Recent CSV import batches with row counts and status." },
    () => run(() => listBatches()),
  );

  server.registerTool(
    "list_agents",
    { title: "List agents", description: "The 22 company agents with number, name and division." },
    () =>
      run(async () =>
        db.agent.findMany({
          orderBy: { number: "asc" },
          select: { number: true, name: true, division: true, slug: true },
        }),
      ),
  );

  return server;
}
