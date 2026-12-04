import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { scriptedReplies, welcomeMessage } from "./replies";

process.env.DATABASE_URL = "file:./test-messages.db";

const { db } = await import("@/server/db");
const { openThread, sendMessage, sendScriptedReply, getThread, listThreads, getReplySuggestions } = await import("./messages.service");

const AGENT = {
  slug: "test-bot",
  number: 99,
  name: "Test Bot",
  division: "Test",
  reportsTo: "chief-of-staff",
  primaryOutput: "test output",
  mission: "Test mission.",
  playbookMd:
    "# Playbook\n\n## Mission\n\nTest.\n\n## Reports to\n\nchief-of-staff\n\n## Decision rights\n\n- Draft screening notes.\n- Flag fatal flaws.\n\n## Responsibilities\n\n- Do screening.",
  skillsJson: "[]",
  queueStagesJson: "[]",
};

beforeAll(async () => {
  execSync("npx prisma db push --skip-generate --force-reset", {
    env: { ...process.env, DATABASE_URL: "file:./test-messages.db" },
    stdio: "pipe",
  });
  await db.agent.create({ data: AGENT });
});

describe("scripted replies", () => {
  it("builds playbook-derived replies that state the approval boundary", () => {
    const replies = scriptedReplies({ ...AGENT, primaryOutput: AGENT.primaryOutput });
    expect(replies.length).toBeGreaterThanOrEqual(2);
    expect(replies[0]).toContain("Test Bot");
    expect(replies.join(" ")).toContain("without J. Barlek approving the exact action");
    expect(replies.join(" ")).toContain("Draft screening notes.");
    expect(replies.join(" ")).not.toContain("Reports to");
  });

  it("welcome copy is explicit that replies are scripted", () => {
    expect(welcomeMessage({ mission: AGENT.mission })).toContain("labeled Scripted");
  });
});

describe("message center service", () => {
  it("opens one standing thread per agent and returns it on repeat", async () => {
    const first = await openThread({ agentSlug: AGENT.slug });
    expect(first.created).toBe(true);
    const second = await openThread({ agentSlug: AGENT.slug });
    expect(second).toEqual({ threadId: first.threadId, created: false });

    const audit = await db.activity.findFirst({ where: { action: "thread.created", entityId: first.threadId } });
    expect(audit?.actor).toBe("J. Barlek");
  });

  it("rejects unknown agents", async () => {
    await expect(openThread({ agentSlug: "nobody" })).rejects.toThrow(/not in the 22-agent catalog/);
  });

  it("stores messages and audit metadata without copying the body", async () => {
    const { threadId } = await openThread({ agentSlug: AGENT.slug });
    const body = "Owner phone is 555-0100 and the ask is $1.2M.";
    await sendMessage({ threadId, body });

    const detail = await getThread(threadId);
    expect(detail?.messages.at(-1)?.body).toBe(body);
    expect(detail?.messages.at(-1)?.authorType).toBe("user");

    const audit = await db.activity.findFirst({ where: { action: "message.sent", entityId: threadId } });
    expect(audit).not.toBeNull();
    expect(audit?.summary).toContain(`${body.length} chars`);
    expect(audit?.detailJson ?? "").not.toContain("555-0100");
  });

  it("labels scripted replies as agent-authored and scripted", async () => {
    const { threadId } = await openThread({ agentSlug: AGENT.slug });
    await sendScriptedReply({ threadId, body: "Scripted position." });

    const detail = await getThread(threadId);
    const message = detail?.messages.at(-1);
    expect(message?.authorType).toBe("agent");
    expect(message?.authorName).toBe(AGENT.name);
    expect(message?.scripted).toBe(true);

    const audit = await db.activity.findFirst({ where: { action: "message.scripted_sent", entityId: threadId } });
    expect(audit?.detailJson ?? "").toContain('"scripted":true');
  });

  it("lists threads newest first and exposes reply suggestions", async () => {
    const threads = await listThreads();
    expect(threads.length).toBeGreaterThan(0);
    expect(threads[0]?.agent?.slug).toBe(AGENT.slug);

    const suggestions = await getReplySuggestions(threads[0]!.id);
    expect(suggestions.length).toBeGreaterThanOrEqual(2);
  });
});
