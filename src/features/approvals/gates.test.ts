import { describe, expect, it } from "vitest";
import { canonicalize, checkApproval, hashScope } from "./gates";

const request = {
  gate: "outreach_campaign" as const,
  subjectType: "lead",
  subjectId: "lead_1",
  scopeHash: hashScope({ channel: "letter", recipients: ["a", "b"] }),
};

const approval = {
  gate: "outreach_campaign",
  subjectType: "lead",
  subjectId: "lead_1",
  scopeHash: request.scopeHash,
  status: "approved",
  expiresAt: new Date(Date.now() + 86_400_000),
};

describe("canonicalize", () => {
  it("is key-order independent", () => {
    expect(canonicalize({ b: 1, a: { d: 2, c: 3 } })).toBe(canonicalize({ a: { c: 3, d: 2 }, b: 1 }));
  });

  it("drops undefined but keeps null", () => {
    expect(canonicalize({ a: undefined, b: null })).toBe('{"b":null}');
  });
});

describe("checkApproval", () => {
  it("passes an exact, unexpired approval", () => {
    expect(checkApproval(approval, request).ok).toBe(true);
  });

  it("fails when any payload byte changes", () => {
    const changed = { ...request, scopeHash: hashScope({ channel: "letter", recipients: ["a", "b", "c"] }) };
    const check = checkApproval(approval, changed);
    expect(check.ok).toBe(false);
    expect(check.reason).toMatch(/scope does not match/);
  });

  it("fails an expired approval", () => {
    const check = checkApproval({ ...approval, expiresAt: new Date(Date.now() - 1000) }, request);
    expect(check.ok).toBe(false);
    expect(check.reason).toMatch(/expired/);
  });

  it("fails a rejected approval", () => {
    const check = checkApproval({ ...approval, status: "rejected" }, request);
    expect(check.ok).toBe(false);
    expect(check.reason).toMatch(/rejected/);
  });

  it("fails when no approval exists", () => {
    expect(checkApproval(null, request).ok).toBe(false);
  });
});
