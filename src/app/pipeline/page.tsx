import Link from "next/link";
import { listParcels } from "@/features/parcels/parcels.service";
import { MARKET_DEFINITIONS } from "@/features/markets/markets";
import { STAGES, STAGE_LABELS, TRACK_LABELS, TRACKS, type Stage, type Track } from "@/types/domain";
import { formatAcres, formatDate } from "@/lib/utils";
import { readParam, type SearchParams } from "@/lib/action-result";
import { Card, Chip, EmptyState, Notice, PageHeader, StageChip, Table, Td, Th } from "@/components/ui/primitives";
import { buttonClass, selectClass } from "@/components/ui/form";

export const dynamic = "force-dynamic";

export const metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const stage = readParam(params, "stage");
  const track = readParam(params, "track");
  const county = readParam(params, "county");
  const query = readParam(params, "q");

  const parcels = await listParcels({
    stage: stage && (STAGES as readonly string[]).includes(stage) ? stage : undefined,
    track: track && (TRACKS as readonly string[]).includes(track) ? track : undefined,
    county,
    query,
  });

  return (
    <div>
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />
      <PageHeader
        eyebrow="Sourcing"
        title="Pipeline"
        description="One row per parcel, newest activity first. Every lead starts at Found and only moves through the transition map; price and outreach stages are gated."
        actions={
          <Link href="/pipeline/new" className={buttonClass}>
            Add parcel
          </Link>
        }
      />

      <Card bodyClassName="px-4 py-3">
        <form className="grid grid-cols-2 gap-2 lg:grid-cols-[1fr_180px_180px_170px_auto]" method="get">
          <input
            type="search"
            name="q"
            defaultValue={query ?? ""}
            placeholder="Parcel key, address or municipality"
            className={`${selectClass} col-span-2 lg:col-span-1`}
          />
          <select name="stage" defaultValue={stage ?? ""} className={selectClass} aria-label="Stage">
            <option value="">All stages</option>
            {STAGES.map((value) => (
              <option key={value} value={value}>
                {STAGE_LABELS[value]}
              </option>
            ))}
          </select>
          <select name="track" defaultValue={track ?? ""} className={selectClass} aria-label="Track">
            <option value="">All tracks</option>
            {TRACKS.map((value) => (
              <option key={value} value={value}>
                {TRACK_LABELS[value]}
              </option>
            ))}
          </select>
          <select name="county" defaultValue={county ?? ""} className={selectClass} aria-label="County">
            <option value="">All counties</option>
            {MARKET_DEFINITIONS.map((market) => (
              <option key={market.county} value={market.county}>
                {market.county} County
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClass}>
            Filter
          </button>
        </form>
      </Card>

      <div className="mt-5">
        {parcels.length === 0 ? (
          <EmptyState
            title="No parcels match this view"
            description="Add the first parcel or clear the filters. Intake CSV templates can also stage a batch for review."
            action={
              <Link href="/pipeline/new" className={buttonClass}>
                Add parcel
              </Link>
            }
          />
        ) : (
          <Card bodyClassName="px-0 py-0">
            <Table>
              <thead>
                <tr>
                  <Th>Parcel</Th>
                  <Th>Track</Th>
                  <Th>Stage</Th>
                  <Th>Owner</Th>
                  <Th>Acres</Th>
                  <Th>Score</Th>
                  <Th>Underwriting</Th>
                  <Th>Updated</Th>
                </tr>
              </thead>
              <tbody>
                {parcels.map((parcel) => {
                  const lead = parcel.leads[0];
                  const underwriting = parcel.underwritings[0];
                  return (
                    <tr key={parcel.parcelKey} className="hover:bg-white/50">
                      <Td>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/parcels/${parcel.parcelKey}`} className="font-mono text-[12px] font-medium text-forest-800 underline decoration-forest-200">
                            {parcel.parcelKey}
                          </Link>
                          {parcel.recordClass === "sample" ? <Chip tone="border-ochre-300 bg-ochre-50 text-ochre-700">Sample</Chip> : null}
                        </div>
                        <div className="mt-0.5 text-xs text-ink-faint">
                          {parcel.municipality ?? "Municipality unknown"} · {parcel.county} County
                        </div>
                      </Td>
                      <Td className="text-xs text-ink-soft">{lead ? TRACK_LABELS[lead.track as Track] : "—"}</Td>
                      <Td>{lead ? <StageChip stage={lead.stage as Stage} /> : "—"}</Td>
                      <Td className="max-w-44 truncate text-xs text-ink-soft">{parcel.owners[0]?.legalName ?? "—"}</Td>
                      <Td className="whitespace-nowrap text-xs">{formatAcres(parcel.recordedAcres ?? parcel.gisAcres)}</Td>
                      <Td className="text-xs">{lead?.qualificationScore ?? "—"}</Td>
                      <Td className="text-xs">
                        {underwriting ? (
                          <span className="font-mono">{underwriting.uwId}</span>
                        ) : (
                          <span className="text-ink-faint">Not started</span>
                        )}
                      </Td>
                      <Td className="whitespace-nowrap text-xs text-ink-faint">{formatDate(parcel.updatedAt)}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>
        )}
      </div>
      <p className="mt-3 text-[11px] text-ink-faint">
        Showing up to 300 parcels. County, municipality and track values are working assumptions until a named source is recorded.
      </p>
    </div>
  );
}
