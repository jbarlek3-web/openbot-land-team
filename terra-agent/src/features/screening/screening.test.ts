import { describe, expect, it } from "vitest";
import { FATAL_FLAWS, TRACK_FIT_CRITERIA, evaluateScreening, type ScreenCheck } from "./screening";

const clearFatal: ScreenCheck[] = FATAL_FLAWS.map((c) => ({ key: c.key, label: c.label, status: "clear" }));
const fitChecks: ScreenCheck[] = TRACK_FIT_CRITERIA.residential_communities.map((c) => ({
  key: c.key,
  label: c.label,
  status: "clear",
}));

describe("evaluateScreening", () => {
  it("pursues when nothing is flagged or unknown", () => {
    const result = evaluateScreening({ fatalFlaws: clearFatal, trackFit: fitChecks });
    expect(result.recommendation).toBe("pursue");
    expect(result.fatalFlaw).toBe("none");
    expect(result.trackFit).toBe("fit");
  });

  it("passes on any fatal flaw", () => {
    const fatal = clearFatal.map((c) => (c.key === "access" ? { ...c, status: "flag" as const } : c));
    const result = evaluateScreening({ fatalFlaws: fatal, trackFit: fitChecks });
    expect(result.recommendation).toBe("pass");
    expect(result.fatalFlaw).toBe("pass");
    expect(result.reasons).toContain("Fatal flaw: No legal or practical access.");
  });

  it("holds when fatal-flaw evidence is unknown", () => {
    const fatal = clearFatal.map((c) => (c.key === "utilities" ? { ...c, status: "unknown" as const } : c));
    const result = evaluateScreening({ fatalFlaws: fatal, trackFit: fitChecks });
    expect(result.recommendation).toBe("hold");
    expect(result.fatalFlaw).toBe("hold");
  });

  it("passes when track fit fails", () => {
    const fit = fitChecks.map((c) => (c.key === "builder_demand" ? { ...c, status: "flag" as const } : c));
    const result = evaluateScreening({ fatalFlaws: clearFatal, trackFit: fit });
    expect(result.recommendation).toBe("pass");
    expect(result.trackFit).toBe("unfit");
  });
});
