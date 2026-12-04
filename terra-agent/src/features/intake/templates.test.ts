import { describe, expect, it } from "vitest";
import { CSV_TEMPLATES, parseCsv, validateHeaders } from "./templates";

const parcels = CSV_TEMPLATES.find((template) => template.key === "parcels")!;

describe("CSV templates", () => {
  it("defines the 12 supplied templates", () => {
    expect(CSV_TEMPLATES).toHaveLength(12);
    expect(CSV_TEMPLATES.filter((t) => t.promotion === "enabled").map((t) => t.key)).toEqual([
      "parcels",
      "leads",
      "owners",
      "suppression",
    ]);
  });

  it("accepts the exact supplied header", () => {
    const text = `${parcels.headers.join(",")}\n`;
    const { headers } = parseCsv(text);
    expect(validateHeaders(parcels, headers)).toEqual({ ok: true, missing: [], unexpected: [] });
  });

  it("names missing and unexpected columns", () => {
    const headers = parcels.headers.filter((header) => header !== "parcel_id").concat("owner_name");
    const check = validateHeaders(parcels, headers);
    expect(check.ok).toBe(false);
    expect(check.missing).toEqual(["parcel_id"]);
    expect(check.unexpected).toEqual(["owner_name"]);
  });

  it("parses rows into header-keyed records", () => {
    const text = [
      parcels.headers.join(","),
      "PA-DAUPHIN-1,PA,Dauphin,1,Derry Township,,,,,,,,,,,,,,,,,,unverified,",
    ].join("\n");
    const { rows } = parseCsv(text);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.parcel_key).toBe("PA-DAUPHIN-1");
    expect(rows[0]?.municipality).toBe("Derry Township");
  });
});
