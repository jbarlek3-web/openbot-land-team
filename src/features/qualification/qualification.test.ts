import { describe, expect, it } from "vitest";
import { SCORECARD, SCORECARD_POINTS, scoreQualification, type ScoreEntry } from "./qualification";

const allKeys = SCORECARD.flatMap((c) => c.criteria.map((criterion) => criterion.key));

describe("scoreQualification", () => {
  it("totals to 100 points", () => {
    expect(SCORECARD_POINTS).toBe(100);
  });

  it("scores every met criterion at full points", () => {
    const entries: ScoreEntry[] = allKeys.map((criterionKey) => ({ criterionKey, status: "met" }));
    const result = scoreQualification(entries);

    expect(result.total).toBe(100);
    expect(result.band).toBe("present_for_underwriting");
    expect(result.missing).toHaveLength(0);
  });

  it("scores missing evidence as zero and names it", () => {
    const entries: ScoreEntry[] = allKeys
      .filter((key) => key !== "access")
      .map((criterionKey) => ({ criterionKey, status: "met" }));
    const result = scoreQualification(entries);

    expect(result.total).toBe(94);
    expect(result.missing).toContainEqual(expect.objectContaining({ key: "access", points: 6 }));
  });

  it("holds at 55–74 points", () => {
    const entries: ScoreEntry[] = [
      { criterionKey: "approved_geography", status: "met" },
      { criterionKey: "track_fit", status: "met" },
      { criterionKey: "zoning_or_adjacency", status: "met" },
      { criterionKey: "access", status: "met" },
      { criterionKey: "frontage", status: "met" },
      { criterionKey: "topography", status: "met" },
      { criterionKey: "soils", status: "met" },
      { criterionKey: "public_utility", status: "met" },
      { criterionKey: "well_septic", status: "met" },
      { criterionKey: "by_right", status: "met" },
    ];
    const result = scoreQualification(entries);

    expect(result.total).toBe(55);
    expect(result.band).toBe("hold_for_evidence");
  });

  it("lets a fatal flaw override any score", () => {
    const entries: ScoreEntry[] = allKeys.map((criterionKey) => ({ criterionKey, status: "met" }));
    const result = scoreQualification(entries, { fatalOverride: true });

    expect(result.total).toBe(100);
    expect(result.band).toBe("pass");
    expect(result.fatalOverride).toBe(true);
  });

  it("rejects unknown criteria instead of silently ignoring them", () => {
    expect(() => scoreQualification([{ criterionKey: "not_a_criterion", status: "met" }])).toThrow(
      /Unknown scorecard criterion/,
    );
  });
});
