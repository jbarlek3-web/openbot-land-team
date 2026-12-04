import Link from "next/link";
import { db } from "@/server/db";
import { createUnderwritingAction } from "@/features/underwriting/underwriting.actions";
import { TrackFields } from "@/features/underwriting/components/TrackFields";
import { defaultInputs } from "@/features/underwriting/underwriting";
import { EVIDENCE_LABELS, EVIDENCE_LABEL_TEXT, TRACK_LABELS, type Track } from "@/types/domain";
import { readParam, type SearchParams } from "@/lib/action-result";
import { Card, Chip, EmptyState, Notice, PageHeader } from "@/components/ui/primitives";
import { Field, FormGrid, SubmitButton, buttonClass, inputClass, selectClass, textareaClass } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "New underwriting packet" };

const HARD = [
  { key: "earthwork", label: "Earthwork and grading" },
  { key: "roads", label: "Roads and access" },
  { key: "utilities", label: "Water, sewer and utilities" },
  { key: "stormwater", label: "Stormwater and erosion control" },
  { key: "pennDOT", label: "PennDOT HOP and traffic" },
] as const;

const SOFT = [
  { key: "engineering", label: "Engineering and survey" },
  { key: "municipal", label: "Municipal fees and zoning counsel" },
  { key: "carry", label: "Taxes, insurance and carry" },
] as const;

function evidenceSelect(name: string, defaultValue = "unverified") {
  return (
    <select name={name} defaultValue={defaultValue} className={selectClass} aria-label={`${name} evidence label`}>
      {EVIDENCE_LABELS.map((label) => (
        <option key={label} value={label}>
          {EVIDENCE_LABEL_TEXT[label]}
        </option>
      ))}
    </select>
  );
}

export default async function NewUnderwritingPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const preselected = readParam(params, "lead");
  const leads = await db.lead.findMany({
    where: { stage: { in: ["qualified", "underwriting"] } },
    include: { parcel: { select: { parcelKey: true, county: true, municipality: true, recordClass: true } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  const defaults = defaultInputs("luxury_residential");

  return (
    <div className="max-w-4xl">
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />
      <PageHeader
        eyebrow="Residual model"
        title="New underwriting packet"
        description="Inputs are working assumptions until each cost line carries a source. The model blocks presentation on zero lots, a negative residual, unverified inputs and a finished-lot ratio above the track anchor."
        actions={
          <Link href="/underwriting" className={buttonClass}>
            Back to packets
          </Link>
        }
      />

      {leads.length === 0 ? (
        <EmptyState
          title="No qualified leads"
          description="A lead must reach Qualified through screening and the 100-point scorecard before a packet can be built."
          action={
            <Link href="/pipeline" className={buttonClass}>
              Open pipeline
            </Link>
          }
        />
      ) : (
        <form action={createUnderwritingAction} className="space-y-5">
          <Card eyebrow="Subject" title="Lead and recommendation">
            <FormGrid cols={3}>
              <Field label="Lead" htmlFor="leadId" className="sm:col-span-2">
                <select id="leadId" name="leadId" required defaultValue={preselected ?? ""} className={selectClass}>
                  <option value="" disabled>
                    Choose a qualified lead
                  </option>
                  {leads.map((lead) => (
                    <option key={lead.leadId} value={lead.leadId}>
                      {lead.leadId} · {lead.parcel.parcelKey} · {lead.parcel.municipality ?? lead.parcel.county} · {TRACK_LABELS[lead.track as Track]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Recommendation" htmlFor="recommendation">
                <select id="recommendation" name="recommendation" defaultValue="hold" className={selectClass}>
                  <option value="pursue">Pursue</option>
                  <option value="hold">Hold</option>
                  <option value="pass">Pass</option>
                </select>
              </Field>
            </FormGrid>
          </Card>

          <Card eyebrow="Revenue" title="Product line">
            <FormGrid cols={3}>
              <TrackFields defaultTrack="luxury_residential" />
              <Field label="Lot count" htmlFor="lotCount">
                <input id="lotCount" name="lotCount" type="number" min="0" step="1" required className={inputClass} />
              </Field>
              <Field label="Average home selling price ($)" htmlFor="avgSellingPrice">
                <input id="avgSellingPrice" name="avgSellingPrice" type="number" min="0" step="1000" required className={inputClass} />
              </Field>
              <Field label="Product evidence" htmlFor="productEvidence">
                {evidenceSelect("productEvidence")}
              </Field>
            </FormGrid>
          </Card>

          <Card eyebrow="Costs" title="Hard costs" action={<div className="w-52">{evidenceSelect("hardEvidence")}</div>}>
            <FormGrid cols={3}>
              {HARD.map((line) => (
                <Field key={line.key} label={line.label} htmlFor={`hard_${line.key}`}>
                  <input id={`hard_${line.key}`} name={`hard_${line.key}`} type="number" min="0" step="1000" defaultValue={0} className={inputClass} />
                </Field>
              ))}
            </FormGrid>
            <p className="mt-3 text-[11px] text-ink-faint">The label at right applies to every hard-cost line until each line is sourced individually.</p>
          </Card>

          <Card eyebrow="Costs" title="Soft costs" action={<div className="w-52">{evidenceSelect("softEvidence")}</div>}>
            <FormGrid cols={3}>
              {SOFT.map((line) => (
                <Field key={line.key} label={line.label} htmlFor={`soft_${line.key}`}>
                  <input id={`soft_${line.key}`} name={`soft_${line.key}`} type="number" min="0" step="1000" defaultValue={0} className={inputClass} />
                </Field>
              ))}
            </FormGrid>
          </Card>

          <Card eyebrow="Exit" title="Selling costs and profit">
            <FormGrid cols={4}>
              <Field label="Commission (%)" htmlFor="commissionPct">
                <input id="commissionPct" name="commissionPct" type="number" step="0.1" min="0" max="100" defaultValue={defaults.selling.commissionPct * 100} className={inputClass} />
              </Field>
              <Field label="Transfer tax (%)" htmlFor="transferTaxPct">
                <input id="transferTaxPct" name="transferTaxPct" type="number" step="0.1" min="0" max="100" defaultValue={defaults.selling.transferTaxPct * 100} className={inputClass} />
              </Field>
              <Field label="Closing costs (%)" htmlFor="closingPct">
                <input id="closingPct" name="closingPct" type="number" step="0.1" min="0" max="100" defaultValue={defaults.selling.closingPct * 100} className={inputClass} />
              </Field>
              <Field label="Auction costs ($)" htmlFor="auctionCosts">
                <input id="auctionCosts" name="auctionCosts" type="number" min="0" step="500" defaultValue={0} className={inputClass} />
              </Field>
              <Field label="Selling evidence" htmlFor="sellingEvidence">
                {evidenceSelect("sellingEvidence", "working_assumption")}
              </Field>
              <Field label="Contingency (%)" htmlFor="contingencyPct">
                <input id="contingencyPct" name="contingencyPct" type="number" step="0.1" min="0" max="100" defaultValue={defaults.contingencyPct * 100} className={inputClass} />
              </Field>
              <Field label="Target profit (%)" htmlFor="targetProfitPct">
                <input id="targetProfitPct" name="targetProfitPct" type="number" step="0.1" min="0" max="100" defaultValue={defaults.targetProfitPct * 100} className={inputClass} />
              </Field>
              <label className="flex items-end gap-2 pb-2 text-[13px] text-ink-soft">
                <input type="checkbox" name="paperLots" className="size-4 rounded border-line-strong" />
                Paper lots (entitled, unimproved)
              </label>
            </FormGrid>
          </Card>

          <Card eyebrow="Context" title="Packet notes">
            <Field label="Notes for the reviewer" htmlFor="notes">
              <textarea id="notes" name="notes" rows={3} className={textareaClass} placeholder="What still needs confirmation before presentation" />
            </Field>
            <p className="mt-2 text-[11px] text-ink-faint">Packet notes are not stored on the model; record assumptions in evidence so they carry a label and a source.</p>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton>Run model and save packet</SubmitButton>
            <Chip tone="border-line bg-parchment/60 text-ink-soft">Model v1.0.0 · stored with every packet</Chip>
          </div>
        </form>
      )}
    </div>
  );
}
