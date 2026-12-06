import { CSV_TEMPLATES, getTemplate } from "@/features/intake/templates";
import { listBatches } from "@/features/intake/intake.service";
import { promoteBatchAction, uploadCsvAction } from "@/features/intake/intake.actions";
import { formatDateTime } from "@/lib/utils";
import { readParam, type SearchParams } from "@/lib/action-result";
import { Card, Chip, EmptyState, Notice, PageHeader, Table, Td, Th, THead, TBody, Tr } from "@/components/ui/primitives";
import { Field, SubmitButton, inputClass, selectClass } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Intake" };

function rowErrors(json: string | null): number {
  if (!json) return 0;
  try {
    const parsed = JSON.parse(json) as unknown[];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export default async function IntakePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const batches = await listBatches();
  const promotable = new Set(CSV_TEMPLATES.filter((template) => template.promotion === "enabled").map((template) => template.key));

  return (
    <div className="space-y-6">
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />
      <PageHeader
        eyebrow="Records"
        title="Intake"
        description="Stage a CSV against one of the twelve templates, review the batch, then promote it. Parcels, leads, owners and suppression promote; the other eight templates stay staged until their workflow exists."
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Card eyebrow="CSV" title="Stage a batch">
          <form action={uploadCsvAction} className="space-y-3">
            <Field label="Template" htmlFor="templateKey">
              <select id="templateKey" name="templateKey" required defaultValue="parcels" className={selectClass}>
                {CSV_TEMPLATES.map((template) => (
                  <option key={template.key} value={template.key}>
                    {template.label} — {template.fileName} ({template.promotion === "enabled" ? "promotes" : "staged only"})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="CSV file" htmlFor="file" hint="Header must match the template exactly. Files up to 5 MB.">
              <input id="file" name="file" type="file" accept=".csv,text/csv" required className={`${inputClass} file:mr-3 file:rounded file:border-0 file:bg-parchment file:px-2 file:py-1 file:text-xs`} />
            </Field>
            <SubmitButton>Stage batch</SubmitButton>
          </form>
          <div className="mt-4 border-t border-line pt-3">
            <div className="eyebrow mb-2">Template rules</div>
            <ul className="space-y-1.5">
              {CSV_TEMPLATES.map((template) => (
                <li key={template.key} className="flex items-start gap-2 text-[12px] leading-5">
                  <Chip tone={template.promotion === "enabled" ? "border-forest-300 bg-forest-50 text-forest-800" : "border-line bg-parchment/60 text-ink-soft"}>
                    {template.promotion === "enabled" ? "Promotes" : "Staged"}
                  </Chip>
                  <span className="text-ink-soft">
                    <span className="font-medium text-ink">{template.fileName}</span> — {template.promotionNote}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card eyebrow="Batches" title="Import history">
          {batches.length === 0 ? (
            <EmptyState title="No batches yet" description="Stage a parcels.csv or owners.csv export to see it here before promotion." />
          ) : (
            <Table>
              <THead>
                <Tr>
                  <Th>Batch</Th>
                  <Th>File</Th>
                  <Th>Rows</Th>
                  <Th>Status</Th>
                  <Th />
                </Tr>
              </THead>
              <TBody>
                {batches.map((batch) => {
                  const template = getTemplate(batch.template);
                  const errors = rowErrors(batch.errorsJson);
                  return (
                    <Tr key={batch.id}>
                      <Td>
                        <div className="text-[12px]">{template?.label ?? batch.template}</div>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{formatDateTime(batch.createdAt)}</div>
                      </Td>
                      <Td className="max-w-44 truncate text-xs">{batch.fileName}</Td>
                      <Td className="text-xs">{batch.rowCount}</Td>
                      <Td>
                        <Chip tone={batch.status === "promoted" ? "border-forest-300 bg-forest-50 text-forest-800" : batch.status === "rejected" ? "border-clay/40 bg-clay/5 text-rust" : "border-ochre-300 bg-ochre-50 text-ochre-700"}>
                          {batch.status}
                          {errors > 0 ? ` · ${errors} err` : ""}
                        </Chip>
                      </Td>
                      <Td>
                        {promotable.has(batch.template) && batch.status === "staged" ? (
                          <form action={promoteBatchAction}>
                            <input type="hidden" name="batchId" value={batch.id} />
                            <SubmitButton variant="secondary" className="px-2 py-1 text-[11px]">
                              Promote
                            </SubmitButton>
                          </form>
                        ) : (
                          <span className="text-[11px] text-ink-faint">{promotable.has(batch.template) ? "—" : "Staged only"}</span>
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          )}
        </Card>
      </div>

      <Card eyebrow="Boundary" title="What intake never does">
        <p className="text-[13px] leading-6 text-ink-soft">
          Importing a row never approves contact, price or a market. Every promoted parcel starts at Found with unverified evidence and a screen
          task; owners start with unknown authority and contact permission; suppression rows immediately mark matching owners do-not-contact.
        </p>
      </Card>
    </div>
  );
}
