import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { AGENTS } from "../src/features/agents/agent.catalog";
import { MARKET_DEFINITIONS, TRACK_PROFILES } from "../src/features/markets/markets";

const db = new PrismaClient();

function readPlaybook(file: string): string {
  const fullPath = path.join(process.cwd(), "content", "agents", file);
  return readFileSync(fullPath, "utf8");
}

async function main() {
  for (const market of MARKET_DEFINITIONS) {
    const record = await db.market.upsert({
      where: { state_county: { state: market.state, county: market.county } },
      create: { state: market.state, county: market.county, status: "research", notes: market.notes },
      update: { notes: market.notes },
    });

    for (const municipality of market.municipalities) {
      await db.municipality.upsert({
        where: { marketId_name: { marketId: record.id, name: municipality.name } },
        create: {
          marketId: record.id,
          name: municipality.name,
          corridor: municipality.corridor,
        },
        update: { corridor: municipality.corridor },
      });
    }
  }

  for (const profile of TRACK_PROFILES) {
    await db.trackProfile.upsert({
      where: { track: profile.track },
      create: {
        track: profile.track,
        label: profile.label,
        tractMin: profile.tractMin,
        tractMax: profile.tractMax,
        tractNotes: profile.tractNotes,
        zoningPreference: profile.zoningPreference,
        infrastructure: profile.infrastructure,
        yieldMin: profile.yieldMin,
        yieldMax: profile.yieldMax,
        lotSize: profile.lotSize,
        endHomePrice: profile.endHomePrice,
        locationDriver: profile.locationDriver,
        dispositionRoutes: profile.dispositionRoutes,
        evidenceLabel: "working_assumption",
      },
      update: {
        label: profile.label,
        tractMin: profile.tractMin,
        tractMax: profile.tractMax,
        tractNotes: profile.tractNotes,
        zoningPreference: profile.zoningPreference,
        infrastructure: profile.infrastructure,
        yieldMin: profile.yieldMin,
        yieldMax: profile.yieldMax,
        lotSize: profile.lotSize,
        endHomePrice: profile.endHomePrice,
        locationDriver: profile.locationDriver,
        dispositionRoutes: profile.dispositionRoutes,
      },
    });
  }

  for (const agent of AGENTS) {
    const playbookMd = readPlaybook(agent.playbookFile);
    await db.agent.upsert({
      where: { slug: agent.slug },
      create: {
        slug: agent.slug,
        number: agent.number,
        name: agent.name,
        division: agent.division,
        reportsTo: agent.reportsTo,
        primaryOutput: agent.primaryOutput,
        mission: agent.mission,
        playbookMd,
        skillsJson: JSON.stringify(agent.skills),
        queueStagesJson: JSON.stringify(agent.queueStages),
        isManager: agent.isManager ?? false,
      },
      update: {
        number: agent.number,
        name: agent.name,
        division: agent.division,
        reportsTo: agent.reportsTo,
        primaryOutput: agent.primaryOutput,
        mission: agent.mission,
        playbookMd,
        skillsJson: JSON.stringify(agent.skills),
        queueStagesJson: JSON.stringify(agent.queueStages),
        isManager: agent.isManager ?? false,
      },
    });
  }

  await db.appSetting.upsert({
    where: { key: "company" },
    create: { key: "company", value: "Shadow Solutions" },
    update: { value: "Shadow Solutions" },
  });
  await db.appSetting.upsert({
    where: { key: "mission_land_relationship" },
    create: {
      key: "mission_land_relationship",
      value: "Mission Land Co. is a prospective client or partner. Shadow Solutions is independent and claims no affiliation.",
    },
    update: {
      value: "Mission Land Co. is a prospective client or partner. Shadow Solutions is independent and claims no affiliation.",
    },
  });

  const counts = {
    markets: await db.market.count(),
    municipalities: await db.municipality.count(),
    tracks: await db.trackProfile.count(),
    agents: await db.agent.count(),
  };
  console.log("Seed complete", counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
