import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/primitives";
import { AGENTS } from "@/features/agents/agent.catalog";
import { ShowcaseWorkspace, type ShowcaseAgent } from "@/features/visitors/components/ShowcaseWorkspace";
import { VISITOR_COOKIE } from "@/features/visitors/visitors.rules";
import { findVisitorByToken, recordVisitorView } from "@/features/visitors/visitors.service";
import { DIVISION_LABELS } from "@/types/domain";

export const dynamic = "force-dynamic";
export const metadata = { title: "AI Agent Land Development office", robots: { index: false, follow: false } };

/** Public, read-only office. Requires a visitor session from /visit; every load is logged. */
export default async function ShowcasePage() {
  const token = (await cookies()).get(VISITOR_COOKIE)?.value;
  let visitor: Awaited<ReturnType<typeof findVisitorByToken>> = null;
  try {
    visitor = await findVisitorByToken(token);
    if (visitor) await recordVisitorView(visitor.id, "/showcase");
  } catch (error) {
    console.error("Showcase visitor lookup failed", error);
  }
  if (!visitor) redirect("/visit");

  // Catalog roles only: no live queues, records or approvals reach this page.
  const agents: ShowcaseAgent[] = AGENTS.map((agent) => ({
    number: agent.number,
    name: agent.name,
    division: DIVISION_LABELS[agent.division],
    mission: agent.mission,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Shadow Solutions"
        title="AI Agent Land Development office"
        description="Twenty-two specialist agents covering land acquisition, feasibility, entitlements, design, construction and portfolio operations. Drag to look around; tap a robot to meet it."
      />
      <ShowcaseWorkspace agents={agents} />
    </div>
  );
}
