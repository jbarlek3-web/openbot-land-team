"use client";

import { buttonClass } from "@/components/ui/form";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <div className="eyebrow">Something failed</div>
      <h1 className="mt-2 font-display text-3xl text-ink">The page could not load</h1>
      <p className="mt-2 text-sm leading-6 text-ink-soft">
        No data was changed by a failed read. If this happened after an action, check the audit log for the recorded outcome.
      </p>
      <button type="button" onClick={reset} className={`${buttonClass} mt-6`}>
        Try again
      </button>
    </div>
  );
}
