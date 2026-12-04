import Link from "next/link";
import { listApprovals } from "@/features/approvals/approvals.service";
import { decideApprovalAction } from "@/features/approvals/approvals.actions";
import { GATE_DESCRIPTIONS, GATE_LABELS, type Gate } from "@/types/domain";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { readParam, type SearchParams } from "@/lib/action-result";
import { ApprovalStatusChip, Card, Chip, EmptyState, Notice, PageHeader } from "@/components/ui/primitives";
import { Field, SubmitButton, buttonClass, dangerButtonClass, inputClass, secondaryButtonClass, textareaClass } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Approvals" };

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
] as const;

function scopeValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return String(value);
  return String(value);
}

function decisionButton(label: string, decision: string, className: string) {
  return (
    <button type="submit" name="decision" value={decision} className={className}>
      {label}
    </button>
  );
}

export default async function ApprovalsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const tab = readParam(params, "status") ?? "pending";
  const status =
    tab === "approved" ? "approved" : tab === "rejected" ? "rejected" : tab === "pending" ? "pending" : undefined;
  const approvals = await listApprovals({ status });
  const pending = approvals.filter((approval) => approval.status === "pending").length;

  return (
    <div>
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />
      <PageHeader
        eyebrow="Human gates"
        title="Approvals"
        description="J. Barlek approves the exact action, not a category. Price and outreach gates match the stored scope hash; a changed price, term, copy version or sender is refused."
      />

      <div className="mb-5 flex flex-wrap gap-1.5">
        {TABS.map((item) => (
          <Link
            key={item.key}
            href={item.key === "pending" ? "/approvals" : `/approvals?status=${item.key}`}
            className={`rounded-md border px-3 py-1.5 text-xs ${
              tab === item.key ? "border-forest-700 bg-forest-800 text-paper" : "border-line bg-panel/60 text-ink-soft hover:bg-panel"
            }`}
          >
            {item.label}
            {item.key === "pending" && pending > 0 ? <span className="ml-1.5 font-mono text-[10px] text-ochre-300">{pending}</span> : null}
          </Link>
        ))}
      </div>

      {approvals.length === 0 ? (
        <EmptyState
          title={tab === "pending" ? "Nothing waiting on J. Barlek" : "No approvals in this view"}
          description="Price, outreach and market gates appear here the moment a request is created. Approval never happens implicitly."
        />
      ) : (
        <div className="space-y-4">
          {approvals.map((approval) => (
            <Card
              key={approval.approvalId}
              eyebrow={`${GATE_LABELS[approval.gate as Gate] ?? approval.gate} · ${approval.approvalId}`}
              title={approval.title}
              action={
                <div className="flex items-center gap-2">
                  {approval.recordClass === "sample" ? <Chip tone="border-ochre-300 bg-ochre-50 text-ochre-700">Sample</Chip> : null}
                  <ApprovalStatusChip status={approval.status} />
                </div>
              }
            >
              <p className="mb-3 text-[12px] leading-5 text-ink-faint">{GATE_DESCRIPTIONS[approval.gate as Gate] ?? "Human approval gate."}</p>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                {Object.entries(approval.scope).map(([key, value]) => (
                  <div key={key}>
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{key.replaceAll("_", " ")}</dt>
                    <dd className="text-[13px] text-ink">
                      {key === "price" && typeof value === "number" ? formatMoney(value) : scopeValue(value)}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-3 text-[11px] text-ink-faint">
                <span>Requested by {approval.requestedBy}</span>
                <span>Created {formatDateTime(approval.createdAt)}</span>
                {approval.decidedAt ? <span>Decided {formatDateTime(approval.decidedAt)}</span> : null}
                {approval.expiresAt ? <span>Expires {formatDate(approval.expiresAt)}</span> : null}
                {approval.subjectHref && approval.subjectRef ? (
                  <Link href={approval.subjectHref} className="text-forest-700 underline decoration-forest-300">
                    Open {approval.subjectRef}
                  </Link>
                ) : null}
              </div>

              {approval.conditions ? (
                <p className="mt-3 rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-[12px] leading-5 text-teal-900">
                  Conditions: {approval.conditions}
                </p>
              ) : null}

              {approval.status === "pending" ? (
                <form action={decideApprovalAction} className="mt-4 space-y-3 rounded-md border border-line bg-panel/40 px-3 py-3">
                  <input type="hidden" name="approvalId" value={approval.approvalId} />
                  <input type="hidden" name="redirectTo" value="/approvals" />
                  <div className="grid gap-3 sm:grid-cols-[1fr_170px]">
                    <Field label="Conditions" htmlFor={`conditions-${approval.approvalId}`}>
                      <textarea id={`conditions-${approval.approvalId}`} name="conditions" rows={2} className={textareaClass} placeholder="Required for a conditional approval" />
                    </Field>
                    <Field label="Expires" htmlFor={`expires-${approval.approvalId}`}>
                      <input id={`expires-${approval.approvalId}`} name="expiresAt" type="date" className={inputClass} />
                    </Field>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {decisionButton("Approve", "approved", buttonClass)}
                    {decisionButton("Approve with conditions", "approved_with_conditions", secondaryButtonClass)}
                    {decisionButton("Reject", "rejected", dangerButtonClass)}
                  </div>
                </form>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
