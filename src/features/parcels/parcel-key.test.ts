import { describe, expect, it } from "vitest";
import { buildParcelKey, isSameParcel, normalizeCounty, parseParcelKey } from "./parcel-key";

describe("buildParcelKey", () => {
  it("normalizes state, county and parcel id", () => {
    expect(buildParcelKey("pa", "Dauphin County", " 12-345-678 ")).toBe("PA-DAUPHIN-12-345-678");
  });

  it("keeps meaningful dashes and collapses whitespace", () => {
    expect(buildParcelKey("PA", "Perry", "12 345 678")).toBe("PA-PERRY-12-345-678");
  });

  it("refuses an empty parcel id", () => {
    expect(() => buildParcelKey("PA", "Perry", "   ")).toThrow(/Parcel identifier is required/);
  });
});

describe("normalizeCounty", () => {
  it("strips the county suffix and punctuation", () => {
    expect(normalizeCounty("Cumberland County")).toBe("CUMBERLAND");
    expect(normalizeCounty("St. Mary's")).toBe("ST_MARY_S");
  });
});

describe("parseParcelKey", () => {
  it("round-trips", () => {
    expect(parseParcelKey("PA-DAUPHIN-12-345-678")).toEqual({
      state: "PA",
      county: "DAUPHIN",
      parcelId: "12-345-678",
    });
  });

  it("returns null for malformed keys", () => {
    expect(parseParcelKey("PA")).toBeNull();
  });
});

describe("isSameParcel", () => {
  it("treats punctuation variants as the same parcel for dedupe", () => {
    expect(
      isSameParcel(
        { state: "PA", county: "Dauphin County", parcelId: "12-345-678" },
        { state: "pa", county: "DAUPHIN", parcelId: "12345678" },
      ),
    ).toBe(true);
  });

  it("keeps different parcels apart", () => {
    expect(
      isSameParcel(
        { state: "PA", county: "Dauphin", parcelId: "12-345-678" },
        { state: "PA", county: "Dauphin", parcelId: "12-345-679" },
      ),
    ).toBe(false);
  });
});
