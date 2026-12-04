export interface ScoreCriterion {
  key: string;
  label: string;
  points: number;
  evidence: string;
}

export interface ScoreCategory {
  key: string;
  label: string;
  points: number;
  criteria: ScoreCriterion[];
}

/**
 * Deal-Sourcing Launch Plan §6. Only evidence that is present scores; missing
 * evidence scores zero and is named. The score ranks work — it never approves
 * contact, price or contract.
 */
export const SCORECARD: readonly ScoreCategory[] = [
  {
    key: "track_market",
    label: "Track and market fit",
    points: 15,
    criteria: [
      { key: "approved_geography", label: "Approved geography", points: 5, evidence: "County and municipality on the approved market list." },
      { key: "track_fit", label: "Track fit documented", points: 5, evidence: "Luxury, community or rural track fit with the reason." },
      { key: "zoning_or_adjacency", label: "Zoning or adjacent-development path", points: 5, evidence: "Zoning indication, overlay, cluster or adjacent community evidence." },
    ],
  },
  {
    key: "physical",
    label: "Physical developability",
    points: 20,
    criteria: [
      { key: "access", label: "Legal and practical access", points: 6, evidence: "Recorded access or frontage evidence; no unidentified third party." },
      { key: "frontage", label: "Road frontage", points: 4, evidence: "Frontage length and road classification." },
      { key: "topography", label: "Topography and constrained acres", points: 5, evidence: "Slope, floodplain, wetlands, easement and buffer estimate with source." },
      { key: "soils", label: "Soils and stormwater indicators", points: 5, evidence: "Soils mapping or screening layer; professional confirmation still needed." },
    ],
  },
  {
    key: "utility",
    label: "Utility path",
    points: 15,
    criteria: [
      { key: "public_utility", label: "Public water and sewer capacity indication", points: 8, evidence: "Service area and capacity indication; authority confirmation still needed." },
      { key: "well_septic", label: "Well and septic evidence", points: 7, evidence: "Perc or probe evidence, or a documented well feasibility path." },
    ],
  },
  {
    key: "entitlement",
    label: "Entitlement path",
    points: 15,
    criteria: [
      { key: "by_right", label: "By-right path", points: 5, evidence: "Ordinance section and zoning district." },
      { key: "overlay", label: "Overlay, cluster or TND path", points: 5, evidence: "Overlay district or density-bonus provision with source." },
      { key: "subdivision", label: "Subdivision or land-development path", points: 5, evidence: "SALDO process, filing requirements and meeting calendar." },
    ],
  },
  {
    key: "owner_broker",
    label: "Owner or broker route",
    points: 10,
    criteria: [
      { key: "owner_of_record", label: "Owner of record resolved", points: 4, evidence: "Deed or tax record with source date." },
      { key: "authority", label: "Authority indicators", points: 3, evidence: "Entity, estate or trust status and who can convey." },
      { key: "contact_permission", label: "Contact permission status", points: 3, evidence: "Permission state recorded; suppression checked." },
    ],
  },
  {
    key: "exit",
    label: "Exit evidence",
    points: 15,
    criteria: [
      { key: "exit_route", label: "Exit route identified", points: 8, evidence: "Builder, lot buyer, homesite buyer, JV or capital route." },
      { key: "exit_verification", label: "Exit evidence verified and dated", points: 7, evidence: "Named source and verification date for the buyer or builder criteria." },
    ],
  },
  {
    key: "economics",
    label: "Economics readiness",
    points: 10,
    criteria: [
      { key: "price_terms", label: "Price and terms as stated", points: 4, evidence: "Seller or broker statement, dated, separate from recommended price." },
      { key: "model_inputs", label: "Model inputs sourced", points: 6, evidence: "Yield, price, ratio, hard, soft and selling inputs with evidence labels." },
    ],
  },
] as const;

export const SCORECARD_POINTS = SCORECARD.reduce((sum, category) => sum + category.points, 0);

export type CriterionStatus = "met" | "missing" | "conflict";

export interface ScoreEntry {
  criterionKey: string;
  status: CriterionStatus;
  note?: string;
}

export interface MissingCriterion {
  key: string;
  label: string;
  points: number;
  status: CriterionStatus;
}

export interface CategoryResult {
  key: string;
  label: string;
  earned: number;
  available: number;
}

export type ScoreBand = "present_for_underwriting" | "hold_for_evidence" | "pass";

export interface QualificationResult {
  total: number;
  available: number;
  band: ScoreBand;
  categories: CategoryResult[];
  missing: MissingCriterion[];
  fatalOverride: boolean;
}

const ALL_CRITERIA = SCORECARD.flatMap((category) =>
  category.criteria.map((criterion) => ({ ...criterion, categoryKey: category.key })),
);

export function scoreQualification(
  entries: ScoreEntry[],
  options: { fatalOverride?: boolean } = {},
): QualificationResult {
  const byKey = new Map<string, ScoreEntry>();
  for (const entry of entries) {
    if (!ALL_CRITERIA.some((criterion) => criterion.key === entry.criterionKey)) {
      throw new Error(`Unknown scorecard criterion: ${entry.criterionKey}`);
    }
    byKey.set(entry.criterionKey, entry);
  }

  const missing: MissingCriterion[] = [];
  const categories: CategoryResult[] = SCORECARD.map((category) => {
    let earned = 0;
    for (const criterion of category.criteria) {
      const entry = byKey.get(criterion.key);
      if (entry?.status === "met") {
        earned += criterion.points;
      } else {
        missing.push({
          key: criterion.key,
          label: criterion.label,
          points: criterion.points,
          status: entry?.status ?? "missing",
        });
      }
    }
    return { key: category.key, label: category.label, earned, available: category.points };
  });

  const total = categories.reduce((sum, category) => sum + category.earned, 0);
  const fatalOverride = options.fatalOverride ?? false;

  const band: ScoreBand = fatalOverride
    ? "pass"
    : total >= 75
      ? "present_for_underwriting"
      : total >= 55
        ? "hold_for_evidence"
        : "pass";

  return { total, available: SCORECARD_POINTS, band, categories, missing, fatalOverride };
}

export const BAND_LABELS: Record<ScoreBand, string> = {
  present_for_underwriting: "Present for underwriting",
  hold_for_evidence: "Hold for named evidence",
  pass: "Pass or long-term nurture",
};
