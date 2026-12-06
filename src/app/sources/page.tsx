import { PA_SOURCES } from "@/features/sources/pa-sources";
import { listPullRecords } from "@/features/sources/sources.service";
import { savePullRecordAction } from "@/features/sources/sources.actions";
import { AGENTS } from "@/features/agents/agent.catalog";
import { formatDate } from "@/lib/utils";
import { readParam, type SearchParams } from "@/lib/action-result";
import { Card, Chip, EmptyState, Notice, PageHeader, Table, Td, Th, THead, TBody, Tr } from "@/components/ui/primitives";
import { Field, FormGrid, SubmitButton, inputClass, selectClass, textareaClass } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sources" };

const KIND_LABELS: Record<string, string> = {
  clearinghouse: "Clearinghouse",
  portal: "Portal",
  record: "Record",
  guidance: "Guidance",
};

export default async function SourcesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const pulls = await listPullRecords();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />
      <PageHeader
        eyebrow="Pennsylvania open data"
        title="Sources"
        description="The four sources inspected on 2026-12-04, their caveats, and the pull register. A clearinghouse is not the controlling record; parcel, zoning, utility, wetlands and title determinations need the controlling source or a professional confirmation."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {PA_SOURCES.map((source) => (
          <Card
            key={source.id}
            eyebrow={KIND_LABELS[source.kind] ?? source.kind}
            title={source.name}
            action={
              <a href={source.url} target="_blank" rel="noreferrer" className="text-xs text-forest-700 underline decoration-forest-300">
                Open source
              </a>
            }
          >
            <p className="text-[13px] leading-6 text-ink-soft">{source.whatItIs}</p>
            <div className="mt-3 border-t border-line pt-3">
              <div className="eyebrow mb-1">Access method</div>
              <p className="text-[12px] leading-5 text-ink-soft">{source.accessMethod}</p>
            </div>
            <div className="mt-3">
              <div className="eyebrow mb-1">Caveats</div>
              <ul className="list-disc space-y-1 pl-4 text-[12px] leading-5 text-ink-soft">
                {source.caveats.map((caveat) => (
                  <li key={caveat}>{caveat}</li>
                ))}
              </ul>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {source.agentRoles.map((role) => (
                <Chip key={`${source.id}-${role.agent}`} tone="border-line bg-parchment/60 text-ink-soft">
                  Agent {role.agent}: {role.role}
                </Chip>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card eyebrow="Register" title="Record a data pull">
          <form action={savePullRecordAction} className="space-y-3">
            <Field label="Source name" htmlFor="sourceName">
              <select id="sourceName" name="sourceName" required defaultValue={PA_SOURCES[0]?.name ?? ""} className={selectClass}>
                {PA_SOURCES.map((source) => (
                  <option key={source.id} value={source.name}>
                    {source.name}
                  </option>
                ))}
                <option value="Other — describe in notes">Other</option>
              </select>
            </Field>
            <Field label="Source URL" htmlFor="sourceUrl">
              <input id="sourceUrl" name="sourceUrl" type="url" required placeholder="https://" className={inputClass} />
            </Field>
            <Field label="Dataset title" htmlFor="datasetTitle">
              <input id="datasetTitle" name="datasetTitle" required className={inputClass} />
            </Field>
            <FormGrid cols={2}>
              <Field label="Publisher" htmlFor="publisher">
                <input id="publisher" name="publisher" className={inputClass} />
              </Field>
              <Field label="Retrieval date" htmlFor="retrievalDate">
                <input id="retrievalDate" name="retrievalDate" type="date" required defaultValue={today} className={inputClass} />
              </Field>
            </FormGrid>
            <Field label="Agent" htmlFor="agent">
              <select id="agent" name="agent" required defaultValue="site-feasibility-analyst" className={selectClass}>
                {AGENTS.map((agent) => (
                  <option key={agent.slug} value={agent.slug}>
                    {agent.number}. {agent.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Access method" htmlFor="accessMethod">
              <input id="accessMethod" name="accessMethod" required placeholder="REST query, filtered download, map viewer…" className={inputClass} />
            </Field>
            <Field label="Filters and layers" htmlFor="filters">
              <input id="filters" name="filters" placeholder="County, extent, layer names, row limit" className={inputClass} />
            </Field>
            <Field label="Evidence use" htmlFor="evidenceUse">
              <textarea id="evidenceUse" name="evidenceUse" rows={2} required placeholder="What this pull is used to show" className={textareaClass} />
            </Field>
            <Field label="Still needs confirmation" htmlFor="confirmationNeeded">
              <textarea id="confirmationNeeded" name="confirmationNeeded" rows={2} required placeholder="Controlling source or professional confirmation" className={textareaClass} />
            </Field>
            <FormGrid cols={2}>
              <Field label="License" htmlFor="license">
                <input id="license" name="license" className={inputClass} />
              </Field>
              <Field label="Parcel key (optional)" htmlFor="parcelKey">
                <input id="parcelKey" name="parcelKey" placeholder="PA-DAUPHIN-0001" className={`${inputClass} font-mono`} />
              </Field>
            </FormGrid>
            <SubmitButton>Record pull</SubmitButton>
          </form>
        </Card>

        <Card eyebrow="Append-only" title="Recent pulls">
          {pulls.length === 0 ? (
            <EmptyState title="No pulls recorded" description="Record the dataset, publisher, retrieval date, filters, license and what still needs confirmation." />
          ) : (
            <Table>
              <THead>
                <Tr>
                  <Th>Pull</Th>
                  <Th>Dataset</Th>
                  <Th>Retrieved</Th>
                  <Th>Parcel</Th>
                </Tr>
              </THead>
              <TBody>
                {pulls.slice(0, 20).map((pull) => (
                  <Tr key={pull.sourceId}>
                    <Td className="font-mono text-xs">{pull.sourceId}</Td>
                    <Td>
                      <div className="text-[12px]">{pull.datasetTitle}</div>
                      <div className="text-[11px] text-ink-faint">{pull.sourceName}</div>
                    </Td>
                    <Td className="whitespace-nowrap text-xs">{formatDate(pull.retrievalDate)}</Td>
                    <Td className="font-mono text-[11px] text-ink-faint">{pull.parcel?.parcelKey ?? "—"}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
