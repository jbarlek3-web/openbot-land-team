import { PageHeader } from "@/components/ui/primitives";
import { OfficeWorkspace } from "@/features/office/components/OfficeWorkspace";
import { getOfficeSnapshot } from "@/features/office/office.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Office" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function OfficePage({ searchParams }: { searchParams: SearchParams }) {
  const [{ agents, activity }, params] = await Promise.all([getOfficeSnapshot(), searchParams]);

  // ?agent=<slug> deep link (from agent pages); unknown slugs are ignored.
  const requested = typeof params.agent === "string" ? params.agent : undefined;
  const initialSelected = agents.find((agent) => agent.slug === requested)?.number ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Company"
        title="AI Agent Land Development office"
        description="The 22 agents at work, coloured by live status. Tap a robot to see its queue, tasks and pending approvals. The office is a view only — messages, tasks and approvals still run through their own screens and gates."
      />
      <OfficeWorkspace agents={agents} activity={activity} initialSelected={initialSelected} />
    </div>
  );
}
