import { createHash } from "node:crypto";
import type { ApprovalStatus, Gate } from "@/types/domain";

export class GateError extends Error {
  constructor(
    message: string,
    readonly gate: Gate,
    readonly subjectType: string,
    readonly subjectId: string,
  ) {
    super(message);
    this.name = "GateError";
  }
}

/** Deterministic JSON: object keys sorted at every depth, undefined dropped. */
export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalize(item)).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, v]) => `${JSON.stringify(key)}:${canonicalize(v)}`);
  return `{${entries.join(",")}}`;
}

export function hashScope(value: unknown): string {
  return createHash("sha256").update(canonicalize(value)).digest("hex");
}

export interface ApprovalRecord {
  gate: string;
  subjectType: string;
  subjectId: string;
  scopeHash: string;
  status: ApprovalStatus | string;
  expiresAt: Date | null;
}

export interface ApprovalCheck {
  ok: boolean;
  reason?: string;
}

export function checkApproval(
  approval: ApprovalRecord | null,
  request: { gate: Gate; subjectType: string; subjectId: string; scopeHash: string },
  now: Date = new Date(),
): ApprovalCheck {
  if (!approval) {
    return { ok: false, reason: "No approval exists for this exact action." };
  }
  if (approval.gate !== request.gate) {
    return { ok: false, reason: `Approval is for ${approval.gate}, not ${request.gate}.` };
  }
  if (approval.subjectType !== request.subjectType || approval.subjectId !== request.subjectId) {
    return { ok: false, reason: "Approval is for a different record." };
  }
  if (approval.scopeHash !== request.scopeHash) {
    return { ok: false, reason: "Approval scope does not match the exact payload. Any change voids it." };
  }
  if (approval.status !== "approved" && approval.status !== "approved_with_conditions") {
    return { ok: false, reason: `Approval status is ${approval.status.replaceAll("_", " ")}.` };
  }
  if (approval.expiresAt && approval.expiresAt.getTime() < now.getTime()) {
    return { ok: false, reason: "Approval has expired. Request a new decision." };
  }
  return { ok: true };
}
