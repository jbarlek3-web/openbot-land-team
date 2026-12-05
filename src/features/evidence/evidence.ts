import type { EvidenceLabel } from "@/types/domain";

/** Labels strong enough to drive a price, yield, budget or external promise. */
export const PRICING_GRADE: readonly EvidenceLabel[] = ["verified", "indicated"];

export function isPricingGrade(label: EvidenceLabel): boolean {
  return PRICING_GRADE.includes(label);
}

export function isBlocking(label: EvidenceLabel): boolean {
  return !isPricingGrade(label);
}

/** What the record must show before the label can be upgraded. */
export const EVIDENCE_REQUIREMENTS: Record<EvidenceLabel, string> = {
  verified: "Named controlling source, source date and reviewer on file.",
  indicated: "Public GIS, tax, listing or screening layer with source and date; not yet confirmed by the controlling record.",
  inference: "Analyst inference only. Name the reasoning and the evidence it rests on.",
  working_assumption: "Shadow Solutions working assumption. Not a confirmed client criterion until the client confirms it in writing.",
  reverse_engineered_estimate: "Modeled from observed prices, costs or benchmarks. Not audited financials.",
  unverified: "Not checked. Cannot set price, yield, budget, schedule or an external promise.",
  stale: "Past its refresh date. Re-pull before reliance.",
  conflicting: "Two sources disagree. Show both; do not average.",
  missing: "No evidence. Scores zero and is named as missing.",
};

export interface EvidenceInput {
  field: string;
  label: EvidenceLabel;
  sourceName?: string | null;
  sourceDate?: Date | string | null;
  reviewer?: string | null;
}

export function missingEvidenceFields(items: EvidenceInput[]): string[] {
  return items
    .filter((item) => isBlocking(item.label))
    .map((item) => `${item.field} (${item.label.replaceAll("_", " ")})`);
}

export function evidenceCompleteness(items: EvidenceInput[]): {
  verified: number;
  total: number;
  ratio: number;
} {
  const verified = items.filter((item) => isPricingGrade(item.label)).length;
  return {
    verified,
    total: items.length,
    ratio: items.length === 0 ? 0 : verified / items.length,
  };
}
