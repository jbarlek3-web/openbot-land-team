"use server";

import { revalidatePath } from "next/cache";
import { runSampleWorkflow } from "@/server/sample-workflow";
import { backWithError, backWithOk } from "@/lib/action-result";

export async function runSampleAction(): Promise<void> {
  let summary: string;
  try {
    const result = await runSampleWorkflow();
    summary = `Sample workflow completed: ${result.uwId} → ${result.approvalId} → ${result.offerId}, handoff ${result.handoffTaskId}. No contact occurred.`;
  } catch (error) {
    backWithError("/", error);
  }
  revalidatePath("/", "layout");
  backWithOk("/", summary);
}
