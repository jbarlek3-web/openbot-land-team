import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import { getCommandSnapshot } from "@/features/command/command.service";
import { runSampleAction } from "@/features/command/command.actions";
import { STAGE_LABELS, STAGE_ORDER, type Stage } from "@/types/domain";
import { formatDateTime, formatMoneyCompact } from "@/lib/utils";
import { Card, EmptyState, Meter, Notice, PageHeader, StageChip, Stat, Table, Td, Th, THead, TBody, Tr } from "@/components/ui/primitives";
import { SubmitButton, buttonClass } from "@/components/ui/form";
import { readParam, type SearchParams } from "@/lib/action-result";

export const dynamic = "force-dynamic";

export default async function CommandPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const snapshot = await getCommandSnapshot();
  const activeLeads = Object.entries(snapshot.stageCounts)
    .filter(([stage]) => stage !== "closed" && stage !== "lost" && stage !== "pass")
    .reduce((sum, [, count]) => sum + count, 0);
  const maxStage = Math.max(1, ...STAGE_ORDER.map((stage) => snapshot.stageCounts[stage] ?? 0));

  return (
    <div className="space-y-7">
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />

      <PageHeader
        eyebrow="Shadow Solutions · internal"
        title="Command center"
        description={
          <>
            One operating picture for the Central Pennsylvania pipeline. Counts cover live and sample records together; sample records can
            never be contacted. Working assumptions are labelled, never presented as client commitments.
          </>
        }
        actions={
          <>
            <Link href="/pipeline/new" className={buttonClass}>
              Add parcel
            </Link>
            <Link href="/approvals" className="text-sm text-forest-700 underline decoration-forest-300">
              Review approvals
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Parcels on file"
          value={snapshot.parcelCount}
          detail={`${snapshot.sampleCount} sample · ${snapshot.parcelCount - snapshot.sampleCount} live`}
          tone="forest"
        />
        <Stat label="Open leads" value={activeLeads} detail={`${snapshot.marketCount} approved counties`} />
        <Stat
          label="Presentable packets"
          value={snapshot.presentableCount}
          detail={`${formatMoneyCompact(snapshot.presentableResidual)} residual value across presentable packets`}
          tone="ochre"
        />
        <Stat
          label="Pending approvals"
          value={snapshot.pendingApprovals.length}
          detail={snapshot.overdueTasks > 0 ? `${snapshot.overdueTasks} overdue task(s)` : "No overdue tasks"}
          tone={snapshot.pendingApprovals.length > 0 ? "clay" : "default"}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <Card
          eyebrow="Pipeline"
          title="Stage funnel"
          action={
            <Link href="/pipeline" className="text-xs text-forest-700 underline decoration-forest-300">
              Open pipeline
            </Link>
          }
          bodyClassName="px-4 py-3"
        >
          <ul className="divide-y divide-line">
            {STAGE_ORDER.map((stage) => {
              const count = snapshot.stageCounts[stage] ?? 0;
              return (
                <li key={stage} className="grid grid-cols-[150px_1fr_36px] items-center gap-3 py-2">
                  <Link href={`/pipeline?stage=${stage}`} className="truncate text-[13px] text-ink-soft hover:text-forest-800">
                    {STAGE_LABELS[stage as Stage]}
                  </Link>
                  <Meter value={count} max={maxStage} tone={count === 0 ? "ochre" : "forest"} />
                  <span className="text-right font-mono text-xs text-ink">{count}</span>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-5">
          <Card eyebrow="Proof, not promises" title="Run the sample record">
            <p className="text-[13px] leading-6 text-ink-soft">
              A fictional Dauphin County tract walks the full workflow — intake, fatal-flaw screen, 100-point score, residual underwriting,
              J. Barlek approval packet, internal offer and a feasibility handoff task. It is badged as a sample record, its blockers stay
              visible, and every contact path refuses it.
            </p>
            <form action={runSampleAction} className="mt-4">
              <SubmitButton variant="secondary">
                <FlaskConical className="size-4" strokeWidth={1.75} />
                Run sample workflow
              </SubmitButton>
            </form>
            <p className="mt-2 text-[11px] leading-4 text-ink-faint">Re-runnable: the previous sample chain is replaced, never duplicated.</p>
          </Card>

          <Card eyebrow="Evidence ledger" title="Labels in use">
            {Object.keys(snapshot.evidenceCounts).length === 0 ? (
              <p className="text-sm text-ink-faint">No evidence recorded yet.</p>
            ) : (
              <ul className="space-y-2">
                {Object.entries(snapshot.evidenceCounts)
                  .sort((a, b) => b[1] - a[1])
                  .map(([label, count]) => (
                    <li key={label} className="flex items-center justify-between text-[13px]">
                      <span className="text-ink-soft">{label.replaceAll("_", " ")}</span>
                      <span className="font-mono text-xs text-ink">{count}</span>
                    </li>
                  ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card eyebrow="Human gates" title="Approvals waiting on J. Barlek">
          {snapshot.pendingApprovals.length === 0 ? (
            <EmptyState title="No pending approvals" description="Price, outreach and market gates will appear here the moment they are requested." />
          ) : (
            <ul className="divide-y divide-line">
              {snapshot.pendingApprovals.map((approval) => (
                <li key={approval.approvalId} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div>
                    <div className="text-[13px] font-medium text-ink">{approval.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-faint">
                      {approval.approvalId} · {approval.gate.replaceAll("_", " ")} · {approval.requestedBy}
                    </div>
                  </div>
                  <Link href="/approvals" className="shrink-0 text-xs text-forest-700 underline decoration-forest-300">
                    Decide
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card eyebrow="Next actions" title="Tasks due this week">
          {snapshot.dueSoonTasks.length === 0 ? (
            <EmptyState title="No tasks due this week" description="Screening, scoring, underwriting and handoff tasks land here with an owner and a date." />
          ) : (
            <Table>
              <THead>
                <Tr>
                  <Th>Task</Th>
                  <Th>Owner</Th>
                  <Th>Due</Th>
                </Tr>
              </THead>
              <TBody>
                {snapshot.dueSoonTasks.map((task) => (
                  <Tr key={task.taskId}>
                    <Td>
                      <div className="font-medium">{task.title}</div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{task.taskId}</div>
                    </Td>
                    <Td className="text-xs text-ink-soft">{task.owner}</Td>
                    <Td className="whitespace-nowrap text-xs">{task.dueDate ? formatDateTime(task.dueDate) : "—"}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      </div>

      <Card eyebrow="Append-only" title="Recent activity" action={<Link href="/audit" className="inline-flex items-center gap-1 text-xs text-forest-700 underline decoration-forest-300">Full log <ArrowRight className="size-3" /></Link>}>
        {snapshot.recentActivity.length === 0 ? (
          <EmptyState title="No activity yet" description="Every intake, screen, score, model run, gate decision and outreach record is written here." />
        ) : (
          <ul className="divide-y divide-line">
            {snapshot.recentActivity.map((row) => (
              <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{row.action}</span>
                  <span className="text-[13px] text-ink">{row.summary}</span>
                </div>
                <span className="text-[11px] text-ink-faint">
                  {row.actor} · {formatDateTime(row.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        {(["found", "screened", "qualified", "underwriting", "presented"] as Stage[]).map((stage) => (
          <Link key={stage} href={`/pipeline?stage=${stage}`} className="inline-flex items-center gap-2 rounded-md border border-line bg-panel/50 px-3 py-1.5 text-xs text-ink-soft hover:bg-panel">
            <StageChip stage={stage} />
            {snapshot.stageCounts[stage] ?? 0}
          </Link>
        ))}
      </div>
    </div>
  );
}
