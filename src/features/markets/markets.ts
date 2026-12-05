import type { Track } from "@/types/domain";

export interface MarketDefinition {
  county: string;
  state: string;
  notes: string;
  municipalities: { name: string; corridor: string }[];
}

/**
 * Starting geography from the retained analysis document (doc 12 §1). These are
 * Shadow Solutions working assumptions, not a confirmed client footprint.
 */
export const MARKET_DEFINITIONS: readonly MarketDefinition[] = [
  {
    county: "Dauphin",
    state: "PA",
    notes:
      "South and West Hanover luxury estate pattern; Lower Paxton production corridor; northern Dauphin rural reach. Working assumption from the analysis document.",
    municipalities: [
      { name: "South Hanover Township", corridor: "Luxury Custom Estates — Farm Crest pattern" },
      { name: "West Hanover Township", corridor: "Luxury Custom Estates — Sterling Estates pattern" },
      { name: "Lower Paxton Township", corridor: "Production Residential — Cider Press and Colonial Road pattern" },
      { name: "Derry Township", corridor: "Luxury Custom Estates — Felty Mill Estates pattern" },
      { name: "Northern Dauphin", corridor: "Rural Residential — Harrisburg commuting reach" },
    ],
  },
  {
    county: "Cumberland",
    state: "PA",
    notes:
      "West Shore suburban growth corridors and high-income pockets; western Cumberland rural corridors. Working assumption from the analysis document.",
    municipalities: [
      { name: "West Shore corridor", corridor: "Production Residential — Central Dauphin, Cumberland Valley and West Shore district influence" },
      { name: "High-income Cumberland pockets", corridor: "Luxury Custom Estates" },
      { name: "Western Cumberland", corridor: "Rural Residential — Harrisburg commuting reach" },
    ],
  },
  {
    county: "Perry",
    state: "PA",
    notes:
      "Rural large-acreage homesites. The Pine Grove entity ownership, acreage, parcel count and auction economics remain unverified in the dossier.",
    municipalities: [
      { name: "Centre Township", corridor: "Rural Residential — Pine Grove benchmark (unverified)" },
      { name: "New Bloomfield", corridor: "Rural Residential" },
      { name: "Shermans Dale", corridor: "Rural Residential" },
    ],
  },
] as const;

export interface TrackProfileDefinition {
  track: Track;
  label: string;
  tractMin: number;
  tractMax: number;
  tractNotes: string;
  zoningPreference: string;
  infrastructure: string;
  yieldMin: number;
  yieldMax: number;
  lotSize: string;
  endHomePrice: string;
  locationDriver: string;
  dispositionRoutes: string;
}

export const TRACK_PROFILES: readonly TrackProfileDefinition[] = [
  {
    track: "luxury_residential",
    label: "Luxury Custom Estates",
    tractMin: 25,
    tractMax: 85,
    tractNotes: "25–85+ acres, plus strategic custom infill or tuck-in tracts; partial-tract carve-outs welcome.",
    zoningPreference: "By-right low-density residential or agricultural-residential; avoid contentious rezoning.",
    infrastructure:
      "Private well and perc-approved on-site septic preferred where suitable; underground electric and propane acceptable in the dossier pattern.",
    yieldMin: 15,
    yieldMax: 40,
    lotSize: "1.0–2.5+ acre lots, with select flagship estate tracts up to 13 acres.",
    endHomePrice: "$900,000–$1,750,000+ end-home pattern.",
    locationDriver: "Top-tier public school districts are critical.",
    dispositionRoutes:
      "Builder allocation, exclusive custom-builder lots, direct retail estate-lot sales, joint venture with a custom builder, phased lot release.",
  },
  {
    track: "residential_communities",
    label: "Production Residential Communities",
    tractMin: 20,
    tractMax: 60,
    tractNotes:
      "20–60+ acres, especially 20+ acres where adjacent TND, PRD, cluster or overlay potential may apply.",
    zoningPreference:
      "R-1 or residential with overlay potential where a cooperative map amendment or density bonus may yield about 3.5–5.0+ gross dwelling units per acre.",
    infrastructure: "Public water and public sewer immediately adjacent or extendable by gravity or low-pressure lines.",
    yieldMin: 60,
    yieldMax: 150,
    lotSize: "Compact detached lots about 0.10–0.15 acre plus fee-simple townhomes.",
    endHomePrice: "$300,000–$335,000 townhome and $480,000–$540,000 detached in the dossier pattern.",
    locationDriver: "Strong commuter districts.",
    dispositionRoutes:
      "Bulk entitled-lot takedown, developed-lot takedown, phased builder takedown, joint venture, capital-partner structure.",
  },
  {
    track: "rural_residential",
    label: "Rural Residential Subdivisions",
    tractMin: 50,
    tractMax: 200,
    tractNotes: "50–200+ acres of farms, rolling pasture and wooded tracts.",
    zoningPreference:
      "By-right rural or agricultural allowing large-acreage splits governed by protective deed restrictions.",
    infrastructure:
      "Substantial existing public road frontage; perc-and-probe approved soils; zero or near-zero new road construction preferred.",
    yieldMin: 10,
    yieldMax: 40,
    lotSize: "2.0–15.0 acre parcels including wooded or scenic homesites and farmhouse carve-outs.",
    endHomePrice: "Custom or semi-custom rural homes; deed-restricted minimums of 1,200–1,600 square feet in the benchmark.",
    locationDriver:
      "Secondary to Harrisburg commuting access (about 30 minutes or the Route 322 pattern) and outdoor recreation access.",
    dispositionRoutes:
      "Direct homesite sales, brokered lot sales, local-builder sales, multi-parcel auction, partial-tract resale or carve-out.",
  },
] as const;

export const EXCLUSION_RULES: readonly string[] = [
  "Over-brokered listings priced at retail per-lot expectations that compress residual margin below the working spread.",
  "Hostile boards, likely NIMBY litigation, or uncertain multi-year zoning hearing board appeals.",
  "Mandatory commercial or retail construction, speculative mixed-use pads, multifamily apartments, or condominium regimes where the working track requires fee-simple residential.",
  "Failed perc or probe soils outside public sewer areas, karst or high water table risk, or heavy off-site PennDOT intersection or signal upgrades on low-unit-count tracts.",
  "Small 8-to-15-lot suburban tracts facing heavy PennDOT Highway Occupancy Permit upgrades or public sewer pump-station extensions.",
  "No legal or practical access, unresolved authority to convey, unresolved estate or entity control, or title problems that cannot be cured inside the feasibility period.",
  "Floodplain, wetlands, slope, soils, contamination, conservation, agricultural, lease, mineral, or easement constraints that leave no supported yield.",
  "Any opportunity that would require Shadow Solutions to imply affiliation, employment, authorization, or endorsement with any prospective client or partner before an agreement exists.",
];

export const GREEN_LIGHT_PATTERNS: readonly string[] = [
  "Direct-to-landowner off-market tracts.",
  "Partial-parcel carve-outs and flexible seller structures.",
  "Adjacent-community overlay or piggyback potential and fast cooperative map amendments.",
  "Purely fee-simple residential product with dual-exit optionality.",
  "Extensive existing road frontage.",
  "Natural buffers or creeks that can serve as required open space without destroying yield.",
];

export const CLIENT_CONFIRMATIONS: readonly string[] = [
  "Starting counties and municipalities.",
  "Acreage ranges and yield targets.",
  "Finished-lot ratios, margin or return hurdle.",
  "Capital per deal and maximum raw-land price discipline.",
  "Feasibility period and deposit posture.",
  "Builder takedown preference and walk-away rules.",
];
