import { db } from "../src/server/db";
import { getCommandSnapshot } from "../src/features/command/command.service";
import { getParcelDetail, listParcels } from "../src/features/parcels/parcels.service";
import { getUnderwriting, listUnderwritings } from "../src/features/underwriting/underwriting.service";
import { listApprovals } from "../src/features/approvals/approvals.service";
import { getAgentDetail, listAgents } from "../src/features/agents/agents.service";
import { listBatches } from "../src/features/intake/intake.service";
import { listPullRecords } from "../src/features/sources/sources.service";
import { auditSummary, listActivity } from "../src/features/audit/audit.service";
import { CSV_TEMPLATES } from "../src/features/intake/templates";
import { PA_SOURCES } from "../src/features/sources/pa-sources";
import { MARKET_DEFINITIONS } from "../src/features/markets/markets";
import { getReplySuggestions, getThread, listThreads } from "../src/features/messages/messages.service";

const checks: { name: string; run: () => Promise<string> }[] = [
  {
    name: "command",
    run: async () => {
      const snapshot = await getCommandSnapshot();
      return `${snapshot.parcelCount} parcels, ${snapshot.pendingApprovals.length} pending, ${snapshot.recentActivity.length} events`;
    },
  },
  {
    name: "pipeline",
    run: async () => {
      const rows = await listParcels({});
      return `${rows.length} rows`;
    },
  },
  {
    name: "parcel detail",
    run: async () => {
      const detail = await getParcelDetail("PA-DAUPHIN-SAMPLE-0001");
      if (!detail) throw new Error("Sample parcel missing — run npm run sample.");
      return `${detail.parcel.leads.length} leads, ${detail.parcel.evidence.length} evidence, ${detail.approvals.length} approvals, ${detail.tasks.length} tasks`;
    },
  },
  {
    name: "underwriting detail",
    run: async () => {
      const view = await getUnderwriting("UW-0001");
      if (!view) throw new Error("UW-0001 missing — run npm run sample.");
      if (!view.inputs.products?.length) throw new Error("Stored inputs did not parse.");
      return `${view.uwId} residual ${Math.round(view.outputs.maxRawLandOffer ?? 0)}, presentable=${view.presentable}`;
    },
  },
  {
    name: "underwriting list",
    run: async () => `${(await listUnderwritings()).length} packets`,
  },
  {
    name: "approvals",
    run: async () => {
      const rows = await listApprovals();
      const linked = rows.filter((row) => row.subjectHref).length;
      return `${rows.length} approvals, ${linked} with resolved subject links`;
    },
  },
  {
    name: "agents",
    run: async () => {
      const agents = await listAgents();
      for (const agent of agents) {
        const detail = await getAgentDetail(agent.slug);
        if (!detail) throw new Error(`Agent ${agent.slug} missing.`);
        if (!detail.agent.playbookMd || detail.agent.playbookMd.length < 100) throw new Error(`Agent ${agent.slug} has no playbook text.`);
      }
      return `${agents.length} agents, every playbook present`;
    },
  },
  {
    name: "intake",
    run: async () => `${CSV_TEMPLATES.length} templates, ${(await listBatches()).length} batches`,
  },
  {
    name: "sources",
    run: async () => `${PA_SOURCES.length} PA sources, ${(await listPullRecords()).length} pulls`,
  },
  {
    name: "audit",
    run: async () => {
      const summary = await auditSummary();
      return `${(await listActivity()).length} events (${JSON.stringify(summary)})`;
    },
  },
  {
    name: "markets",
    run: async () => `${MARKET_DEFINITIONS.length} counties, ${MARKET_DEFINITIONS.reduce((sum, m) => sum + m.municipalities.length, 0)} municipalities`,
  },
  {
    name: "messages",
    run: async () => {
      const threads = await listThreads();
      if (threads.length < 22) throw new Error(`Expected one thread per agent, found ${threads.length}. Run npm run db:seed.`);
      const first = threads.find((thread) => thread.kind === "agent" && thread.agentSlug);
      if (!first) throw new Error("No agent thread found.");
      const detail = await getThread(first.id);
      if (!detail?.messages.length) throw new Error("Agent thread has no seeded welcome message.");
      const suggestions = await getReplySuggestions(first.id);
      if (suggestions.length < 2) throw new Error("Scripted reply suggestions missing.");
      return `${threads.length} threads, ${detail.messages.length} messages in ${first.title}, ${suggestions.length} scripted replies`;
    },
  },
];

async function main(): Promise<void> {
  let failed = 0;
  for (const check of checks) {
    try {
      console.log(`ok   ${check.name}: ${await check.run()}`);
    } catch (error) {
      failed += 1;
      console.error(`FAIL ${check.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  await db.$disconnect();
  if (failed > 0) process.exitCode = 1;
  else console.log(`All ${checks.length} page data checks passed.`);
}

main().catch(async (error) => {
  console.error(error);
  await db.$disconnect();
  process.exitCode = 1;
});
