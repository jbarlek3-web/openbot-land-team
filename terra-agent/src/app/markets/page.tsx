import {
  EXCLUSION_RULES,
  GREEN_LIGHT_PATTERNS,
  MARKET_DEFINITIONS,
  MISSION_LAND_CONFIRMATIONS,
  TRACK_PROFILES,
} from "@/features/markets/markets";
import { TRACK_LABELS } from "@/types/domain";
import { Card, Chip, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "Markets" };

export default function MarketsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Geography and criteria"
        title="Markets"
        description="Starting counties and working criteria from the retained analysis. These are Shadow Solutions assumptions, not a confirmed Mission Land footprint; every item marked unverified stays unverified until a named source confirms it."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {MARKET_DEFINITIONS.map((market) => (
          <Card key={market.county} eyebrow={`${market.state} · approved working market`} title={`${market.county} County`}>
            <p className="text-[13px] leading-6 text-ink-soft">{market.notes}</p>
            <ul className="mt-3 space-y-2 border-t border-line pt-3">
              {market.municipalities.map((municipality) => (
                <li key={municipality.name}>
                  <div className="text-[13px] font-medium text-ink">{municipality.name}</div>
                  <div className="text-[11px] leading-4 text-ink-faint">{municipality.corridor}</div>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {TRACK_PROFILES.map((profile) => (
          <Card key={profile.track} eyebrow={`${profile.tractMin}–${profile.tractMax}+ acres`} title={TRACK_LABELS[profile.track]}>
            <dl className="space-y-3 text-[12px] leading-5">
              <div>
                <dt className="eyebrow">Tract</dt>
                <dd className="text-ink-soft">{profile.tractNotes}</dd>
              </div>
              <div>
                <dt className="eyebrow">Zoning</dt>
                <dd className="text-ink-soft">{profile.zoningPreference}</dd>
              </div>
              <div>
                <dt className="eyebrow">Infrastructure</dt>
                <dd className="text-ink-soft">{profile.infrastructure}</dd>
              </div>
              <div>
                <dt className="eyebrow">Yield</dt>
                <dd className="text-ink-soft">
                  {profile.yieldMin}–{profile.yieldMax} lots · {profile.lotSize}
                </dd>
              </div>
              <div>
                <dt className="eyebrow">End home price</dt>
                <dd className="text-ink-soft">{profile.endHomePrice}</dd>
              </div>
              <div>
                <dt className="eyebrow">Exit routes</dt>
                <dd className="text-ink-soft">{profile.dispositionRoutes}</dd>
              </div>
            </dl>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card eyebrow="Buy box" title="Exclusion rules">
          <ul className="list-disc space-y-2 pl-4 text-[12px] leading-5 text-ink-soft">
            {EXCLUSION_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </Card>
        <Card eyebrow="Buy box" title="Green-light patterns">
          <ul className="list-disc space-y-2 pl-4 text-[12px] leading-5 text-ink-soft">
            {GREEN_LIGHT_PATTERNS.map((pattern) => (
              <li key={pattern}>{pattern}</li>
            ))}
          </ul>
        </Card>
        <Card eyebrow="Not confirmed" title="Mission Land questions">
          <p className="mb-3 text-[12px] leading-5 text-ink-soft">
            Nothing on this page is a Mission Land commitment. These items need confirmation before any deal is presented as aligned.
          </p>
          <ul className="space-y-1.5">
            {MISSION_LAND_CONFIRMATIONS.map((item) => (
              <li key={item} className="flex gap-2 text-[12px] leading-5 text-ink-soft">
                <Chip tone="border-ochre-300 bg-ochre-50 text-ochre-700">Open</Chip>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card eyebrow="Model anchors" title="Finished-lot ratio working ranges">
        <p className="text-[13px] leading-6 text-ink-soft">
          Luxury packets anchor at 16.0–22.1% of completed-home value; production communities at 20–22% finished lots and 8–12% unimproved
          entitled paper lots; rural packets have no ratio anchor and screen on low-capex hard cost — the unverified Pine Grove benchmark is
          about $4,500 per lot on a $225,000 homesite — plus direct-sale evidence. A ratio above the anchor blocks presentation unless the
          inputs are verified.
        </p>
      </Card>
    </div>
  );
}
