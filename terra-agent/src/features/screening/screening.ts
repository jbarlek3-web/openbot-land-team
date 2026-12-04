import type { Track } from "@/types/domain";

export type ScreenStatus = "clear" | "flag" | "unknown";
export type ScreenRecommendation = "pursue" | "hold" | "pass";

export interface ScreenCheck {
  key: string;
  label: string;
  status: ScreenStatus;
  note?: string;
}

export interface ScreenCriterion {
  key: string;
  label: string;
  guidance: string;
}

/** Deal-Sourcing Launch Plan §5 fatal-flaw screen. */
export const FATAL_FLAWS: readonly ScreenCriterion[] = [
  { key: "access", label: "No legal or practical access", guidance: "Access depends on an unidentified third party or is not recorded." },
  { key: "zoning_prohibition", label: "Zoning prohibits the track", guidance: "No credible approval path for the intended residential track." },
  { key: "constraints", label: "Constraints leave no supported yield", guidance: "Floodplain, wetlands, slope, soils, karst or contamination." },
  { key: "utilities", label: "Utility path unavailable", guidance: "Public water or sewer required but unavailable, or septic contradicted." },
  { key: "title_authority", label: "Title or authority problem", guidance: "Estate, entity, partial interest, lease, conservation or agricultural restriction." },
  { key: "control_status", label: "Already controlled or in another record", guidance: "Sold, developed, under contract or in active conversation elsewhere." },
  { key: "suppression", label: "Owner or broker opted out", guidance: "Do-not-contact or suppression record exists." },
  { key: "representation", label: "Requires unapproved representation", guidance: "Only path requires impersonation, unlawful data use or an unapproved external claim." },
] as const;

export const TRACK_FIT_CRITERIA: Record<Track, readonly ScreenCriterion[]> = {
  luxury_residential: [
    { key: "estate_zoning", label: "Estate-lot zoning path", guidance: "By-right low-density residential or agricultural-residential." },
    { key: "schools_amenity", label: "School and amenity fit", guidance: "Top-tier district and scenic or privacy features." },
    { key: "well_septic", label: "Well and septic or utility path", guidance: "Perc-approved on-site septic preferred; private well." },
    { key: "custom_builder", label: "Custom-builder demand evidence", guidance: "Named builder program with a verification date." },
  ],
  residential_communities: [
    { key: "builder_demand", label: "Builder demand evidence", guidance: "Regional or national builder criteria with a verification date." },
    { key: "density_path", label: "Density path", guidance: "R-1 or overlay potential toward 3.5–5.0+ gross units per acre." },
    { key: "public_utilities", label: "Public water and sewer", guidance: "Adjacent or extendable by gravity or low-pressure line." },
    { key: "traffic_access", label: "Access and traffic path", guidance: "PennDOT HOP exposure proportionate to unit count." },
  ],
  rural_residential: [
    { key: "large_acreage_split", label: "Large-acreage split path", guidance: "By-right rural or agricultural splits with deed restrictions." },
    { key: "frontage", label: "Substantial existing road frontage", guidance: "Zero or near-zero new road construction." },
    { key: "perc_probe", label: "Perc and probe evidence", guidance: "Soils approved for on-site septic." },
    { key: "direct_buyer", label: "Direct buyer or local-builder demand", guidance: "Homesite sales or local builder evidence with a date." },
  ],
};

export interface ScreeningResult {
  recommendation: ScreenRecommendation;
  fatalFlaw: "none" | "hold" | "pass";
  trackFit: "fit" | "partial" | "unfit";
  reasons: string[];
}

export function evaluateScreening(input: {
  fatalFlaws: ScreenCheck[];
  trackFit: ScreenCheck[];
}): ScreeningResult {
  const reasons: string[] = [];
  const flagged = input.fatalFlaws.filter((check) => check.status === "flag");
  const unknownFatal = input.fatalFlaws.filter((check) => check.status === "unknown");
  const fitFlags = input.trackFit.filter((check) => check.status === "flag");
  const fitUnknown = input.trackFit.filter((check) => check.status === "unknown");

  for (const check of flagged) reasons.push(`Fatal flaw: ${check.label}.`);
  for (const check of unknownFatal) reasons.push(`Fatal-flaw evidence missing: ${check.label}.`);
  for (const check of fitFlags) reasons.push(`Track fit not met: ${check.label}.`);
  for (const check of fitUnknown) reasons.push(`Track-fit evidence missing: ${check.label}.`);

  let fatalFlaw: ScreeningResult["fatalFlaw"] = "none";
  if (flagged.length > 0) fatalFlaw = "pass";
  else if (unknownFatal.length > 0) fatalFlaw = "hold";

  let trackFit: ScreeningResult["trackFit"] = "fit";
  if (fitFlags.length > 0) trackFit = "unfit";
  else if (fitUnknown.length > 0) trackFit = "partial";

  let recommendation: ScreenRecommendation = "pursue";
  if (fatalFlaw === "pass" || trackFit === "unfit") recommendation = "pass";
  else if (fatalFlaw === "hold" || trackFit === "partial") recommendation = "hold";

  if (reasons.length === 0) reasons.push("No fatal flaw or track-fit gap recorded.");

  return { recommendation, fatalFlaw, trackFit, reasons };
}
