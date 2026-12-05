/**
 * Deterministic, playbook-derived replies for agent threads.
 * These are scripted, not model output; every message built here is stored with
 * scripted = true so the UI can label it. No LLM is called.
 */
export interface ReplySource {
  name: string;
  mission: string;
  primaryOutput: string;
  playbookMd: string;
}

const BOUNDARY =
  "Standing boundary: no owner contact, price, signature, spend or publication without J. Barlek approving the exact action. I prepare the work and queue it for that approval.";

/**
 * Pulls the first bullets of a named playbook section (for example "Decision
 * rights"). Headings alone are metadata labels, not useful content.
 */
function sectionBullets(playbookMd: string, heading: string, max: number): string[] {
  const lines = playbookMd.split("\n");
  const start = lines.findIndex((line) => new RegExp(`^##\\s+${heading}\\s*$`, "i").test(line.trim()));
  if (start === -1) return [];
  const bullets: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("## ")) break;
    if (!/^[-*]\s+/.test(trimmed)) continue;
    bullets.push(trimmed.replace(/^[-*]\s+/, "").replace(/\*\*/g, ""));
    if (bullets.length >= max) break;
  }
  return bullets.map((bullet) => (bullet.length > 160 ? `${bullet.slice(0, 157)}…` : bullet));
}

export function scriptedReplies(agent: ReplySource): string[] {
  const rights = sectionBullets(agent.playbookMd, "Decision rights", 2);
  const fallback = sectionBullets(agent.playbookMd, "Responsibilities", 2);
  const replies = [
    `I'm ${agent.name}. ${agent.mission} My primary output is ${agent.primaryOutput}. Tell me what to work on first.`,
    BOUNDARY,
  ];
  const excerpt = rights.length > 0 ? rights : fallback;
  if (excerpt.length > 0) {
    replies.push(`What I may decide on my own: ${excerpt.join(" ")} Anything beyond that goes to J. Barlek before it happens.`);
  }
  return replies;
}

/** First message in a seeded agent thread; scripted like every other agent message. */
export function welcomeMessage(agent: { mission: string }): string {
  return `Ready. ${agent.mission} This channel is scripted from my playbook until a live model is connected; every message I send here is labeled Scripted. What should I work on?`;
}
