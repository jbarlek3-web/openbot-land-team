"use server";

import { revalidatePath } from "next/cache";
import { decideApproval } from "./approvals.service";
import { parseOptionalDate, readRequiredString, readString } from "@/lib/utils";
import { backWithError, backWithOk } from "@/lib/action-result";
import { DomainError } from "@/server/errors";

const DECISIONS = ["approved", "approved_with_conditions", "rejected"] as const;
type Decision = (typeof DECISIONS)[number];

function safeRedirect(value: FormDataEntryValue | null, fallback: string): string {
  const raw = readString(value);
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  return raw;
}

export async function decideApprovalAction(formData: FormData): Promise<void> {
  const approvalId = readRequiredString(formData.get("approvalId"), "approval");
  const redirectTo = safeRedirect(formData.get("redirectTo"), "/approvals");
  try {
    const decision = readRequiredString(formData.get("decision"), "decision");
    if (!(DECISIONS as readonly string[]).includes(decision)) throw new DomainError("Unknown approval decision.");
    await decideApproval({
      approvalId,
      decision: decision as Decision,
      conditions: readString(formData.get("conditions")),
      expiresAt: parseOptionalDate(formData.get("expiresAt")),
    });
  } catch (error) {
    backWithError(redirectTo, error);
  }
  revalidatePath("/approvals");
  revalidatePath("/");
  backWithOk(redirectTo, `${approvalId} decided. The decision, conditions and expiry are recorded in the audit log.`);
}
