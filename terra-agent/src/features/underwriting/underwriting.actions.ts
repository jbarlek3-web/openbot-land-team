"use server";

import { revalidatePath } from "next/cache";
import {
  createOffer,
  createUnderwriting,
  markPresented,
  requestPriceApproval,
} from "./underwriting.service";
import {
  PRODUCT_CLASSES,
  type CostLine,
  type ProductClass,
  type ProductLine,
  type UnderwritingInputs,
} from "./underwriting";
import { isEvidenceLabel, isTrack, type EvidenceLabel } from "@/types/domain";
import { parseOptionalNumber, readRequiredString, readString } from "@/lib/utils";
import { backWithError, backWithOk } from "@/lib/action-result";
import { DomainError } from "@/server/errors";

function evidence(formData: FormData, field: string): EvidenceLabel {
  const raw = readString(formData.get(field)) ?? "unverified";
  if (!isEvidenceLabel(raw)) throw new DomainError(`Unknown evidence label on ${field}.`);
  return raw;
}

function money(formData: FormData, field: string): number {
  const value = parseOptionalNumber(formData.get(field)) ?? 0;
  if (value < 0) throw new DomainError("Costs and prices cannot be negative.");
  return value;
}

function count(formData: FormData, field: string): number {
  const value = parseOptionalNumber(formData.get(field)) ?? 0;
  if (!Number.isInteger(value) || value < 0) throw new DomainError("Lot counts must be whole numbers.");
  return value;
}

function pct(formData: FormData, field: string): number {
  const value = parseOptionalNumber(formData.get(field)) ?? 0;
  if (value < 0 || value > 100) throw new DomainError("Percentages must be between 0 and 100.");
  return value / 100;
}

function costLines(
  formData: FormData,
  prefix: "hard" | "soft",
  definitions: readonly { key: string; label: string }[],
  label: EvidenceLabel,
): CostLine[] {
  return definitions.map((definition, index) => ({
    id: `${prefix === "hard" ? "h" : "s"}${index + 1}`,
    key: definition.key,
    label: definition.label,
    amount: money(formData, `${prefix}_${definition.key}`),
    evidenceLabel: label,
  }));
}

const HARD_COST_LINES = [
  { key: "earthwork", label: "Earthwork and grading" },
  { key: "roads", label: "Roads and access" },
  { key: "utilities", label: "Water, sewer and utilities" },
  { key: "stormwater", label: "Stormwater and erosion control" },
  { key: "pennDOT", label: "PennDOT HOP and traffic mitigation" },
] as const;

const SOFT_COST_LINES = [
  { key: "engineering", label: "Engineering and survey" },
  { key: "municipal", label: "Municipal fees and zoning counsel" },
  { key: "carry", label: "Taxes, insurance and interest carry" },
] as const;

export async function createUnderwritingAction(formData: FormData): Promise<void> {
  let uwId: string;
  try {
    const leadId = readRequiredString(formData.get("leadId"), "lead");
    const track = readRequiredString(formData.get("track"), "track");
    if (!isTrack(track)) throw new DomainError("Choose one of the three approved tracks.");

    const productClass = readRequiredString(formData.get("productClass"), "product class");
    if (!(PRODUCT_CLASSES as readonly string[]).includes(productClass)) throw new DomainError("Unknown product class.");

    const product: ProductLine = {
      id: "p1",
      productClass: productClass as ProductClass,
      lotCount: count(formData, "lotCount"),
      avgSellingPrice: money(formData, "avgSellingPrice"),
      finishedLotRatio: pct(formData, "finishedLotRatioPct"),
      evidenceLabel: evidence(formData, "productEvidence"),
    };

    const recommendation = readRequiredString(formData.get("recommendation"), "recommendation");
    if (recommendation !== "pursue" && recommendation !== "hold" && recommendation !== "pass") {
      throw new DomainError("Unknown recommendation.");
    }

    const inputs: UnderwritingInputs = {
      track,
      products: [product],
      hardCosts: costLines(formData, "hard", HARD_COST_LINES, evidence(formData, "hardEvidence")),
      softCosts: costLines(formData, "soft", SOFT_COST_LINES, evidence(formData, "softEvidence")),
      selling: {
        commissionPct: pct(formData, "commissionPct"),
        transferTaxPct: pct(formData, "transferTaxPct"),
        closingPct: pct(formData, "closingPct"),
        auctionCosts: money(formData, "auctionCosts"),
        evidenceLabel: evidence(formData, "sellingEvidence"),
      },
      contingencyPct: pct(formData, "contingencyPct"),
      targetProfitPct: pct(formData, "targetProfitPct"),
      paperLots: formData.get("paperLots") === "on",
    };

    const result = await createUnderwriting({ leadId, inputs, recommendation });
    uwId = result.underwriting.uwId;
  } catch (error) {
    backWithError("/underwriting/new", error);
  }
  revalidatePath("/underwriting");
  revalidatePath("/");
  backWithOk(`/underwriting/${uwId}`, "Underwriting saved with model version and guardrails. Blocking items must close before presentation.");
}

function priceRequest(formData: FormData) {
  const price = parseOptionalNumber(formData.get("price"));
  if (price === undefined || price <= 0) throw new DomainError("Enter a recommended price greater than zero.");
  return {
    price,
    terms: readRequiredString(formData.get("terms"), "terms"),
    expirationDate: readString(formData.get("expirationDate")),
    speaker: readRequiredString(formData.get("speaker"), "speaker"),
    acknowledgeBlockers: formData.get("acknowledgeBlockers") === "on",
  };
}

export async function requestPriceApprovalAction(formData: FormData): Promise<void> {
  const uwId = readRequiredString(formData.get("uwId"), "underwriting");
  const path = `/underwriting/${uwId}`;
  try {
    await requestPriceApproval({ uwId, ...priceRequest(formData) });
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  revalidatePath("/approvals");
  backWithOk(path, "Price-or-terms approval requested. Nothing may be quoted until J. Barlek approves this exact price, terms and speaker.");
}

export async function markPresentedAction(formData: FormData): Promise<void> {
  const uwId = readRequiredString(formData.get("uwId"), "underwriting");
  const path = `/underwriting/${uwId}`;
  try {
    await markPresented({ uwId });
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  backWithOk(path, "Packet marked presented to J. Barlek.");
}

export async function createOfferAction(formData: FormData): Promise<void> {
  const uwId = readRequiredString(formData.get("uwId"), "underwriting");
  const path = `/underwriting/${uwId}`;
  let offerId: string;
  try {
    const structure = readString(formData.get("structure")) ?? "purchase";
    const result = await createOffer({
      uwId,
      ...priceRequest(formData),
      structure,
    });
    offerId = result.offerId;
  } catch (error) {
    backWithError(path, error);
  }
  revalidatePath(path);
  backWithOk(path, `Offer ${offerId} recorded as approved but not communicated. Seller contact still requires its own approval.`);
}
