import { describe, expect, it } from "vitest";
import { computeUnderwriting, runSensitivity, type UnderwritingInputs } from "./underwriting";

function verifiedInputs(overrides: Partial<UnderwritingInputs> = {}): UnderwritingInputs {
  return {
    track: "residential_communities",
    products: [
      {
        id: "p1",
        productClass: "detached_production",
        lotCount: 100,
        avgSellingPrice: 500_000,
        finishedLotRatio: 0.21,
        evidenceLabel: "verified",
      },
    ],
    hardCosts: [{ id: "h1", key: "site", label: "Site work", amount: 4_000_000, evidenceLabel: "verified" }],
    softCosts: [{ id: "s1", key: "engineering", label: "Engineering", amount: 800_000, evidenceLabel: "verified" }],
    selling: {
      commissionPct: 0.05,
      transferTaxPct: 0.01,
      closingPct: 0.01,
      auctionCosts: 0,
      evidenceLabel: "verified",
    },
    contingencyPct: 0.1,
    targetProfitPct: 0.2,
    paperLots: false,
    ...overrides,
  };
}

describe("computeUnderwriting", () => {
  it("computes residual land value from finished-lot revenue less the full cost stack", () => {
    const result = computeUnderwriting(verifiedInputs());

    expect(result.grossRevenue).toBe(50_000_000);
    expect(result.finishedLotValue).toBe(10_500_000);
    expect(result.sellingTotal).toBe(735_000);
    expect(result.contingency).toBe(480_000);
    expect(result.targetProfit).toBe(2_100_000);
    expect(result.maxRawLandOffer).toBe(2_385_000);
    expect(result.maxRawLandOfferPerLot).toBe(23_850);
    expect(result.presentable).toBe(true);
  });

  it("blocks presentation when any critical input is not verified or indicated", () => {
    const result = computeUnderwriting(
      verifiedInputs({
        hardCosts: [{ id: "h1", key: "site", label: "Site work", amount: 4_000_000, evidenceLabel: "working_assumption" }],
      }),
    );

    expect(result.presentable).toBe(false);
    expect(result.guardrails).toContainEqual(
      expect.objectContaining({ code: "unverified_inputs", severity: "blocking" }),
    );
    expect(result.guardrails.find((g) => g.code === "unverified_inputs")?.message).toContain("Site work cost");
  });

  it("blocks a finished-lot ratio above the working anchor when evidence is unverified", () => {
    const result = computeUnderwriting(
      verifiedInputs({
        products: [
          {
            id: "p1",
            productClass: "detached_production",
            lotCount: 100,
            avgSellingPrice: 500_000,
            finishedLotRatio: 0.25,
            evidenceLabel: "unverified",
          },
        ],
      }),
    );

    expect(result.guardrails).toContainEqual(
      expect.objectContaining({ code: "ratio_above_anchor", severity: "blocking" }),
    );
  });

  it("treats the same ratio as a warning when the ratio is verified", () => {
    const result = computeUnderwriting(
      verifiedInputs({
        products: [
          {
            id: "p1",
            productClass: "detached_production",
            lotCount: 100,
            avgSellingPrice: 500_000,
            finishedLotRatio: 0.25,
            evidenceLabel: "verified",
          },
        ],
      }),
    );

    expect(result.guardrails).toContainEqual(
      expect.objectContaining({ code: "ratio_above_anchor", severity: "warning" }),
    );
    expect(result.presentable).toBe(true);
  });

  it("fails a negative residual", () => {
    const result = computeUnderwriting(
      verifiedInputs({
        hardCosts: [{ id: "h1", key: "site", label: "Site work", amount: 12_000_000, evidenceLabel: "verified" }],
      }),
    );

    expect(result.maxRawLandOffer).toBeLessThan(0);
    expect(result.guardrails).toContainEqual(
      expect.objectContaining({ code: "negative_residual", severity: "blocking" }),
    );
    expect(result.presentable).toBe(false);
  });

  it("fails a model with no lots", () => {
    const result = computeUnderwriting(
      verifiedInputs({
        products: [
          {
            id: "p1",
            productClass: "detached_production",
            lotCount: 0,
            avgSellingPrice: 500_000,
            finishedLotRatio: 0.21,
            evidenceLabel: "verified",
          },
        ],
      }),
    );

    expect(result.guardrails).toContainEqual(expect.objectContaining({ code: "zero_lots", severity: "blocking" }));
  });

  it("flags rural hard cost above the unverified benchmark without blocking", () => {
    const result = computeUnderwriting(
      verifiedInputs({
        track: "rural_residential",
        products: [
          {
            id: "p1",
            productClass: "rural_homesite",
            lotCount: 20,
            avgSellingPrice: 250_000,
            finishedLotRatio: 1,
            evidenceLabel: "verified",
          },
        ],
        hardCosts: [{ id: "h1", key: "site", label: "Site work", amount: 400_000, evidenceLabel: "verified" }],
      }),
    );

    expect(result.guardrails).toContainEqual(
      expect.objectContaining({ code: "rural_hard_cost_above_benchmark", severity: "warning" }),
    );
  });
});

describe("runSensitivity", () => {
  it("orders downside below base below upside", () => {
    const cases = runSensitivity(verifiedInputs());
    const downside = cases.find((c) => c.key === "downside");
    const base = cases.find((c) => c.key === "base");
    const upside = cases.find((c) => c.key === "upside");

    expect(downside?.maxRawLandOffer).toBeLessThan(base?.maxRawLandOffer ?? 0);
    expect(upside?.maxRawLandOffer).toBeGreaterThan(base?.maxRawLandOffer ?? 0);
  });
});
