import { describe, expect, it } from "vitest";
import { csvField, isPublicPath, reportDay, toCsv, visitFormSchema } from "./visitors.rules";

describe("visit form", () => {
  it("normalises a valid email and requires consent", () => {
    const parsed = visitFormSchema.safeParse({ email: "  Pat@Example.COM ", consent: "yes", website: "" });
    expect(parsed.success && parsed.data.email).toBe("pat@example.com");
    expect(visitFormSchema.safeParse({ email: "pat@example.com", consent: "", website: "" }).success).toBe(false);
  });

  it("rejects bad emails and a filled honeypot", () => {
    expect(visitFormSchema.safeParse({ email: "not-an-email", consent: "yes", website: "" }).success).toBe(false);
    expect(visitFormSchema.safeParse({ email: "pat@example.com", consent: "yes", website: "http://spam" }).success).toBe(false);
    expect(visitFormSchema.safeParse({ email: `${"a".repeat(250)}@x.io`, consent: "yes", website: "" }).success).toBe(false);
  });
});

describe("public paths", () => {
  it("matches only the exact public pages and asset prefixes", () => {
    expect(isPublicPath("/visit")).toBe(true);
    expect(isPublicPath("/showcase")).toBe(true);
    expect(isPublicPath("/api/visit")).toBe(true);
    expect(isPublicPath("/assets/office/x.glb")).toBe(true);
    expect(isPublicPath("/visitors")).toBe(false);
    expect(isPublicPath("/office")).toBe(false);
    expect(isPublicPath("/showcase/")).toBe(false);
  });
});

describe("report day", () => {
  it("groups by Eastern time, not UTC", () => {
    // 02:30 UTC on Dec 6 is still Dec 5 in New York.
    expect(reportDay(new Date("2026-12-06T02:30:00Z"))).toBe("2026-12-05");
    expect(reportDay(new Date("2026-12-06T15:00:00Z"))).toBe("2026-12-06");
  });
});

describe("csv", () => {
  it("quotes separators and neutralises formulas", () => {
    expect(csvField('a,"b"')).toBe('"a,""b"""');
    expect(csvField("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(toCsv([["email", "views"], ["pat@example.com", 3]])).toBe("email,views\r\npat@example.com,3\r\n");
  });
});
