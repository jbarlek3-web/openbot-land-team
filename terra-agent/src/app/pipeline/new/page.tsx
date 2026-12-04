import Link from "next/link";
import { createParcelAction } from "@/features/parcels/parcels.actions";
import { MARKET_DEFINITIONS } from "@/features/markets/markets";
import { TRACKS, TRACK_LABELS, TRACK_SHORT } from "@/types/domain";
import { readParam, type SearchParams } from "@/lib/action-result";
import { Card, Notice, PageHeader } from "@/components/ui/primitives";
import { Field, FormGrid, SubmitButton, inputClass, secondaryButtonClass, selectClass, textareaClass } from "@/components/ui/form";

export const metadata = { title: "New parcel" };

export default async function NewParcelPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const municipalities = MARKET_DEFINITIONS.flatMap((market) =>
    market.municipalities.map((municipality) => `${municipality.name} (${market.county})`),
  );

  return (
    <div className="max-w-4xl">
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />
      <PageHeader
        eyebrow="Intake"
        title="Add a parcel"
        description="Intake creates the parcel, the owner of record and the first lead, then schedules an independent screen. Every field you enter starts unverified until a named source and date are recorded."
        actions={
          <Link href="/pipeline" className={secondaryButtonClass}>
            Back to pipeline
          </Link>
        }
      />

      <form action={createParcelAction} className="space-y-5">
        <Card eyebrow="Identity" title="Parcel and source">
          <FormGrid cols={3}>
            <Field label="State" htmlFor="state">
              <input id="state" name="state" defaultValue="PA" maxLength={2} required className={inputClass} />
            </Field>
            <Field label="County" htmlFor="county">
              <select id="county" name="county" required className={selectClass} defaultValue="Dauphin">
                {MARKET_DEFINITIONS.map((market) => (
                  <option key={market.county} value={market.county}>
                    {market.county} County
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Parcel ID (APN)" htmlFor="parcelId">
              <input id="parcelId" name="parcelId" required placeholder="e.g. 63-021-045" className={`${inputClass} font-mono`} />
            </Field>
            <Field label="Municipality" htmlFor="municipality" className="sm:col-span-2">
              <input id="municipality" name="municipality" list="municipalities" placeholder="Township or borough" className={inputClass} />
              <datalist id="municipalities">
                {municipalities.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </Field>
            <Field label="Address or tract name" htmlFor="address">
              <input id="address" name="address" placeholder="Optional" className={inputClass} />
            </Field>
            <Field label="Source name" htmlFor="sourceName" hint="The dataset or record this came from.">
              <input id="sourceName" name="sourceName" required placeholder="e.g. Dauphin County parcel viewer" className={inputClass} />
            </Field>
            <Field label="Source date" htmlFor="sourceDate">
              <input id="sourceDate" name="sourceDate" type="date" defaultValue={today} className={inputClass} />
            </Field>
            <Field label="Track" htmlFor="track">
              <select id="track" name="track" required className={selectClass} defaultValue="">
                <option value="" disabled>
                  Choose a track
                </option>
                {TRACKS.map((track) => (
                  <option key={track} value={track}>
                    {TRACK_LABELS[track]} — {TRACK_SHORT[track]}
                  </option>
                ))}
              </select>
            </Field>
          </FormGrid>
        </Card>

        <Card eyebrow="Physical" title="Acreage, zoning and access">
          <FormGrid cols={3}>
            <Field label="Recorded acres" htmlFor="recordedAcres">
              <input id="recordedAcres" name="recordedAcres" type="number" step="0.01" min="0" className={inputClass} />
            </Field>
            <Field label="GIS acres" htmlFor="gisAcres">
              <input id="gisAcres" name="gisAcres" type="number" step="0.01" min="0" className={inputClass} />
            </Field>
            <Field label="Zoning indication" htmlFor="zoningIndication">
              <input id="zoningIndication" name="zoningIndication" placeholder="e.g. AR-1 (unverified)" className={inputClass} />
            </Field>
            <Field label="Zoning source" htmlFor="zoningSource" className="sm:col-span-2">
              <input id="zoningSource" name="zoningSource" placeholder="Ordinance map or GIS layer name" className={inputClass} />
            </Field>
            <Field label="Access status" htmlFor="accessStatus">
              <input id="accessStatus" name="accessStatus" placeholder="e.g. Frontage on SR 39" className={inputClass} />
            </Field>
            <Field label="Frontage status" htmlFor="frontageStatus">
              <input id="frontageStatus" name="frontageStatus" placeholder="Length and road classification" className={inputClass} />
            </Field>
            <Field label="Utility path" htmlFor="utilityPath" className="sm:col-span-2">
              <input id="utilityPath" name="utilityPath" placeholder="e.g. Well and septic assumed; no capacity letter" className={inputClass} />
            </Field>
          </FormGrid>
        </Card>

        <Card eyebrow="Owner" title="Owner of record">
          <FormGrid cols={2}>
            <Field label="Legal owner name" htmlFor="ownerLegalName" hint="Optional at intake; authority stays unverified either way.">
              <input id="ownerLegalName" name="ownerLegalName" className={inputClass} />
            </Field>
            <Field label="Owner type" htmlFor="ownerType">
              <select id="ownerType" name="ownerType" defaultValue="unknown" className={selectClass}>
                <option value="unknown">Unknown</option>
                <option value="individual">Individual</option>
                <option value="entity">Entity</option>
                <option value="estate">Estate</option>
                <option value="trust">Trust</option>
                <option value="municipal">Municipal</option>
              </select>
            </Field>
          </FormGrid>
        </Card>

        <Card eyebrow="Notes" title="Working notes">
          <Field label="Notes" htmlFor="notes" hint="Keep claims separate from facts. Unverified notes are fine; label them as notes.">
            <textarea id="notes" name="notes" rows={4} className={textareaClass} />
          </Field>
        </Card>

        <div className="flex items-center gap-3">
          <SubmitButton>Create parcel and lead</SubmitButton>
          <span className="text-xs text-ink-faint">Creates L-####, O-#### and a screen task owned by the Site Feasibility Analyst.</span>
        </div>
      </form>
    </div>
  );
}
