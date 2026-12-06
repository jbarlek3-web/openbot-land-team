import { auditSummary, listActivity } from "@/features/audit/audit.service";
import { formatDateTime } from "@/lib/utils";
import { readParam, type SearchParams } from "@/lib/action-result";
import { Card, Chip, EmptyState, Notice, PageHeader, Stat, Table, Td, Th, THead, TBody, Tr } from "@/components/ui/primitives";
import { buttonClass, selectClass } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit log" };

const RESULT_TONE: Record<string, string> = {
  info: "border-line bg-parchment/60 text-ink-soft",
  permitted: "border-forest-300 bg-forest-50 text-forest-800",
  refused: "border-clay/40 bg-clay/5 text-rust",
  failed: "border-clay/40 bg-clay/5 text-rust",
};

const ENTITY_TYPES = ["parcel", "lead", "underwriting", "approval", "outreach", "import", "source"];

export default async function AuditPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const result = readParam(params, "result");
  const entityType = readParam(params, "entityType");
  const [rows, summary] = await Promise.all([
    listActivity({ result, entityType }),
    auditSummary(),
  ]);

  return (
    <div className="space-y-6">
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />
      <PageHeader
        eyebrow="Append-only"
        title="Audit log"
        description="Every intake, screen, score, model run, gate request, gate decision, outreach record and import is written here with an actor and a timestamp. Application code never updates or deletes a row."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="All events" value={Object.values(summary).reduce((sum, count) => sum + count, 0)} />
        <Stat label="Permitted" value={summary.permitted ?? 0} tone="forest" />
        <Stat label="Refused" value={summary.refused ?? 0} tone={summary.refused ? "clay" : "default"} />
        <Stat label="Failures" value={summary.failed ?? 0} tone={summary.failed ? "clay" : "default"} />
      </div>

      <Card bodyClassName="px-4 py-3">
        <form method="get" className="grid grid-cols-2 gap-2 sm:grid-cols-[170px_190px_auto_auto]">
          <select name="result" defaultValue={result ?? ""} className={selectClass} aria-label="Result">
            <option value="">All results</option>
            <option value="info">Info</option>
            <option value="permitted">Permitted</option>
            <option value="refused">Refused</option>
            <option value="failed">Failed</option>
          </select>
          <select name="entityType" defaultValue={entityType ?? ""} className={selectClass} aria-label="Entity type">
            <option value="">All entities</option>
            {ENTITY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClass}>
            Filter
          </button>
        </form>
      </Card>

      {rows.length === 0 ? (
        <EmptyState title="No activity matches" description="Run the sample workflow from the command center to populate the trail." />
      ) : (
        <Card bodyClassName="px-0 py-0">
          <Table>
            <THead>
              <Tr>
                <Th>When</Th>
                <Th>Actor</Th>
                <Th>Action</Th>
                <Th>Summary</Th>
                <Th>Gate</Th>
                <Th>Result</Th>
              </Tr>
            </THead>
            <TBody>
              {rows.map((row) => (
                <Tr key={row.id}>
                  <Td className="whitespace-nowrap text-[11px] text-ink-faint">{formatDateTime(row.at)}</Td>
                  <Td className="text-xs">{row.actor}</Td>
                  <Td className="font-mono text-[11px] text-ink-soft">{row.action}</Td>
                  <Td className="max-w-96 text-[12px] leading-5">{row.summary}</Td>
                  <Td className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{row.gate?.replaceAll("_", " ") ?? "—"}</Td>
                  <Td>
                    <Chip tone={RESULT_TONE[row.result] ?? RESULT_TONE.info}>{row.result}</Chip>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
      <p className="text-[11px] text-ink-faint">Showing the latest {rows.length} events (maximum 300).</p>
    </div>
  );
}
