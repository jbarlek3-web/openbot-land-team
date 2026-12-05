import type { EvidenceLabel, Track } from "@/types/domain";
import { isPricingGrade } from "@/features/evidence/evidence";

export const MODEL_NAME = "Shadow Solutions Residual Land Value";
export const MODEL_VERSION = "1.0.0";

export const PRODUCT_CLASSES = [
  "custom_estate",
  "detached_production",
  "attached_townhome",
  "rural_homesite",
] as const;
export type ProductClass = (typeof PRODUCT_CLASSES)[number];

export const PRODUCT_LABELS: Record<ProductClass, string> = {
  custom_estate: "Custom estate lot",
  detached_production: "Detached production lot",
  attached_townhome: "Attached townhome unit",
  rural_homesite: "Rural homesite",
};

export interface ProductLine {
  id: string;
  productClass: ProductClass;
  lotCount: number;
  avgSellingPrice: number;
  finishedLotRatio: number;
  evidenceLabel: EvidenceLabel;
}

export interface CostLine {
  id: string;
  key: string;
  label: string;
  amount: number;
  evidenceLabel: EvidenceLabel;
  note?: string;
}

export interface SellingInputs {
  commissionPct: number;
  transferTaxPct: number;
  closingPct: number;
  auctionCosts: number;
  evidenceLabel: EvidenceLabel;
}

export interface UnderwritingInputs {
  track: Track;
  products: ProductLine[];
  hardCosts: CostLine[];
  softCosts: CostLine[];
  selling: SellingInputs;
  contingencyPct: number;
  targetProfitPct: number;
  paperLots: boolean;
}

export type GuardrailSeverity = "blocking" | "warning" | "info";

export interface Guardrail {
  code: string;
  severity: GuardrailSeverity;
  message: string;
}

export interface ProductResult {
  productClass: ProductClass;
  lotCount: number;
  avgSellingPrice: number;
  finishedLotRatio: number;
  grossRevenue: number;
  finishedLotValue: number;
  valuePerLot: number;
}

export interface UnderwritingOutputs {
  track: Track;
  lotCount: number;
  grossRevenue: number;
  finishedLotValue: number;
  finishedLotValuePerLot: number;
  hardTotal: number;
  softTotal: number;
  sellingTotal: number;
  contingency: number;
  targetProfit: number;
  maxRawLandOffer: number;
  maxRawLandOfferPerLot: number;
  finishedLotMarginPct: number;
  products: ProductResult[];
  guardrails: Guardrail[];
  blockingCount: number;
  presentable: boolean;
}

/**
 * Working anchors from the retained analysis document (doc 12). These are Shadow
 * Solutions working assumptions, not confirmed client internal thresholds.
 */
export const RATIO_ANCHORS: Record<
  Track,
  { min: number; max: number; paperMin?: number; paperMax?: number; basis: string }
> = {
  luxury_residential: {
    min: 0.16,
    max: 0.221,
    basis: "16.0%–22.1% of completed-home value (Sterling Road / Farm Crest benchmarks)",
  },
  residential_communities: {
    min: 0.2,
    max: 0.22,
    paperMin: 0.08,
    paperMax: 0.12,
    basis: "20%–22% finished lots; 8%–12% unimproved entitled paper lots",
  },
  rural_residential: {
    min: 0,
    max: 1,
    basis: "No ratio anchor; screen on low-capex hard cost and direct-sale evidence",
  },
};

/** Unverified Pine Grove benchmark: existing frontage keeps hard cost near $4,500/lot. */
export const RURAL_HARD_COST_BENCHMARK_PER_LOT = 4_500;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function computeUnderwriting(inputs: UnderwritingInputs): UnderwritingOutputs {
  const guardrails: Guardrail[] = [];

  const products: ProductResult[] = inputs.products.map((line) => {
    const grossRevenue = line.lotCount * line.avgSellingPrice;
    const finishedLotValue = grossRevenue * line.finishedLotRatio;
    return {
      productClass: line.productClass,
      lotCount: line.lotCount,
      avgSellingPrice: line.avgSellingPrice,
      finishedLotRatio: line.finishedLotRatio,
      grossRevenue: round(grossRevenue),
      finishedLotValue: round(finishedLotValue),
      valuePerLot: round(line.avgSellingPrice * line.finishedLotRatio),
    };
  });

  const lotCount = inputs.products.reduce((sum, line) => sum + line.lotCount, 0);
  const grossRevenue = products.reduce((sum, line) => sum + line.grossRevenue, 0);
  const finishedLotValue = products.reduce((sum, line) => sum + line.finishedLotValue, 0);
  const hardTotal = inputs.hardCosts.reduce((sum, line) => sum + line.amount, 0);
  const softTotal = inputs.softCosts.reduce((sum, line) => sum + line.amount, 0);

  const sellingPct = inputs.selling.commissionPct + inputs.selling.transferTaxPct + inputs.selling.closingPct;
  const sellingTotal = finishedLotValue * sellingPct + inputs.selling.auctionCosts;
  const contingency = (hardTotal + softTotal) * inputs.contingencyPct;
  const targetProfit = finishedLotValue * inputs.targetProfitPct;
  const maxRawLandOffer = finishedLotValue - hardTotal - softTotal - sellingTotal - contingency - targetProfit;

  if (lotCount <= 0) {
    guardrails.push({
      code: "zero_lots",
      severity: "blocking",
      message: "No supported lots or units. A yield is required before any land value is calculated.",
    });
  }

  if (maxRawLandOffer <= 0) {
    guardrails.push({
      code: "negative_residual",
      severity: "blocking",
      message: `Supported residual is ${round(maxRawLandOffer).toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      })}. Walk away or hold until a supported input changes.`,
    });
  }

  if (inputs.targetProfitPct <= 0) {
    guardrails.push({
      code: "target_profit_missing",
      severity: "warning",
      message: "No target profit is set. Residual land value is not a supportable offer without a required profit.",
    });
  }

  const criticalInputs: { field: string; label: EvidenceLabel }[] = [
    ...inputs.products.map((p) => ({
      field: `${PRODUCT_LABELS[p.productClass]} yield, price or ratio`,
      label: p.evidenceLabel,
    })),
    ...inputs.hardCosts.map((c) => ({ field: `${c.label} cost`, label: c.evidenceLabel })),
    ...inputs.softCosts.map((c) => ({ field: `${c.label} cost`, label: c.evidenceLabel })),
    { field: "selling-cost assumptions", label: inputs.selling.evidenceLabel },
  ];
  const unverified = criticalInputs.filter((input) => !isPricingGrade(input.label)).map((input) => input.field);

  if (unverified.length > 0) {
    guardrails.push({
      code: "unverified_inputs",
      severity: "blocking",
      message: `${unverified.length} model input${unverified.length === 1 ? "" : "s"} are not verified or indicated: ${unverified.join("; ")}. The packet cannot be presented as supportable until these are sourced or J. Barlek records an exception.`,
    });
  }

  const anchor = RATIO_ANCHORS[inputs.track];
  if (inputs.track !== "rural_residential") {
    for (const line of inputs.products) {
      const max = inputs.paperLots ? (anchor.paperMax ?? anchor.max) : anchor.max;
      const min = inputs.paperLots ? (anchor.paperMin ?? anchor.min) : anchor.min;
      if (line.finishedLotRatio > max) {
        const blocking = line.evidenceLabel !== "verified";
        guardrails.push({
          code: "ratio_above_anchor",
          severity: blocking ? "blocking" : "warning",
          message: `${PRODUCT_LABELS[line.productClass]} finished-lot ratio ${pct(line.finishedLotRatio)} exceeds the ${pct(max)} working anchor (${anchor.basis}). ${
            blocking ? "Stronger comparable or builder evidence is required." : "Verified evidence is on file; J. Barlek must still accept the exception."
          }`,
        });
      } else if (line.finishedLotRatio < min) {
        guardrails.push({
          code: "ratio_below_anchor",
          severity: "info",
          message: `${PRODUCT_LABELS[line.productClass]} finished-lot ratio ${pct(line.finishedLotRatio)} is below the ${pct(min)} working anchor.`,
        });
      }
    }
  } else if (lotCount > 0) {
    const hardPerLot = hardTotal / lotCount;
    if (hardPerLot > RURAL_HARD_COST_BENCHMARK_PER_LOT * 1.5) {
      guardrails.push({
        code: "rural_hard_cost_above_benchmark",
        severity: "warning",
        message: `Hard cost is ${hardPerLot.toLocaleString("en-US", {
          style: "currency",
          currency: "USD",
          maximumFractionDigits: 0,
        })} per homesite against the unverified $${RURAL_HARD_COST_BENCHMARK_PER_LOT.toLocaleString("en-US")}/lot Pine Grove benchmark. Verify frontage and road credits before relying on this case.`,
      });
    }
  }

  const blockingCount = guardrails.filter((g) => g.severity === "blocking").length;

  return {
    track: inputs.track,
    lotCount,
    grossRevenue: round(grossRevenue),
    finishedLotValue: round(finishedLotValue),
    finishedLotValuePerLot: lotCount > 0 ? round(finishedLotValue / lotCount) : 0,
    hardTotal: round(hardTotal),
    softTotal: round(softTotal),
    sellingTotal: round(sellingTotal),
    contingency: round(contingency),
    targetProfit: round(targetProfit),
    maxRawLandOffer: round(maxRawLandOffer),
    maxRawLandOfferPerLot: lotCount > 0 ? round(maxRawLandOffer / lotCount) : 0,
    finishedLotMarginPct: finishedLotValue > 0 ? round(maxRawLandOffer / finishedLotValue) : 0,
    products,
    guardrails,
    blockingCount,
    presentable: blockingCount === 0,
  };
}

export interface SensitivityCase {
  key: "downside" | "base" | "upside";
  label: string;
  change: string;
  maxRawLandOffer: number;
  presentable: boolean;
}

export function runSensitivity(inputs: UnderwritingInputs): SensitivityCase[] {
  const base = computeUnderwriting(inputs);

  const downside = computeUnderwriting({
    ...inputs,
    products: inputs.products.map((p) => ({
      ...p,
      avgSellingPrice: p.avgSellingPrice * 0.95,
      finishedLotRatio: Math.max(0, p.finishedLotRatio - 0.02),
    })),
    hardCosts: inputs.hardCosts.map((c) => ({ ...c, amount: c.amount * 1.1 })),
    targetProfitPct: inputs.targetProfitPct + 0.02,
  });

  const upside = computeUnderwriting({
    ...inputs,
    products: inputs.products.map((p) => ({
      ...p,
      avgSellingPrice: p.avgSellingPrice * 1.03,
    })),
    hardCosts: inputs.hardCosts.map((c) => ({ ...c, amount: c.amount * 0.95 })),
  });

  return [
    {
      key: "downside",
      label: "Downside",
      change: "Home price −5%, ratio −2 pts, hard cost +10%, profit +2 pts",
      maxRawLandOffer: downside.maxRawLandOffer,
      presentable: downside.presentable,
    },
    {
      key: "base",
      label: "Base",
      change: "Inputs as entered",
      maxRawLandOffer: base.maxRawLandOffer,
      presentable: base.presentable,
    },
    {
      key: "upside",
      label: "Upside",
      change: "Home price +3%, hard cost −5%",
      maxRawLandOffer: upside.maxRawLandOffer,
      presentable: upside.presentable,
    },
  ];
}

export function defaultInputs(track: Track): UnderwritingInputs {
  const productByTrack: Record<Track, ProductLine> = {
    luxury_residential: {
      id: "p1",
      productClass: "custom_estate",
      lotCount: 0,
      avgSellingPrice: 0,
      finishedLotRatio: 0.19,
      evidenceLabel: "unverified",
    },
    residential_communities: {
      id: "p1",
      productClass: "detached_production",
      lotCount: 0,
      avgSellingPrice: 0,
      finishedLotRatio: 0.21,
      evidenceLabel: "unverified",
    },
    rural_residential: {
      id: "p1",
      productClass: "rural_homesite",
      lotCount: 0,
      avgSellingPrice: 0,
      finishedLotRatio: 1,
      evidenceLabel: "unverified",
    },
  };

  return {
    track,
    products: [productByTrack[track]],
    hardCosts: [
      { id: "h1", key: "earthwork", label: "Earthwork and grading", amount: 0, evidenceLabel: "unverified" },
      { id: "h2", key: "roads", label: "Roads and access", amount: 0, evidenceLabel: "unverified" },
      { id: "h3", key: "utilities", label: "Water, sewer and utilities", amount: 0, evidenceLabel: "unverified" },
      { id: "h4", key: "stormwater", label: "Stormwater and erosion control", amount: 0, evidenceLabel: "unverified" },
      { id: "h5", key: "pennDOT", label: "PennDOT HOP and traffic mitigation", amount: 0, evidenceLabel: "unverified" },
    ],
    softCosts: [
      { id: "s1", key: "engineering", label: "Engineering and survey", amount: 0, evidenceLabel: "unverified" },
      { id: "s2", key: "municipal", label: "Municipal fees and zoning counsel", amount: 0, evidenceLabel: "unverified" },
      { id: "s3", key: "carry", label: "Taxes, insurance and interest carry", amount: 0, evidenceLabel: "unverified" },
    ],
    selling: {
      commissionPct: 0.05,
      transferTaxPct: 0.01,
      closingPct: 0.01,
      auctionCosts: 0,
      evidenceLabel: "working_assumption",
    },
    contingencyPct: 0.1,
    targetProfitPct: 0.2,
    paperLots: false,
  };
}
