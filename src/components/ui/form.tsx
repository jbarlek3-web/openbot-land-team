import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-md border border-line-strong bg-white/80 px-3 py-2 text-sm text-ink shadow-[inset_0_1px_0_rgba(28,36,29,0.03)] placeholder:text-ink-faint/70 focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20";

export const selectClass =
  "w-full rounded-md border border-line-strong bg-white/80 px-2.5 py-2 text-sm text-ink focus:border-forest-500 focus:outline-none focus:ring-2 focus:ring-forest-500/20";

export const textareaClass = `${inputClass} min-h-20 resize-y leading-6`;

export const labelClass = "eyebrow mb-1 block";

export const buttonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-md bg-forest-800 px-3.5 py-2 text-[13px] font-medium text-paper transition-colors hover:bg-forest-700 focus:outline-none focus:ring-2 focus:ring-forest-500/30 disabled:opacity-60";

export const secondaryButtonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-md border border-line-strong bg-white/70 px-3.5 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-white focus:outline-none focus:ring-2 focus:ring-forest-500/20";

export const dangerButtonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-md border border-clay/40 bg-clay/5 px-3.5 py-2 text-[13px] font-medium text-rust transition-colors hover:bg-clay/10 focus:outline-none focus:ring-2 focus:ring-clay/20";

export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className={labelClass} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-[11px] leading-4 text-ink-faint">{hint}</p> : null}
    </div>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  className,
  formAction,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
}) {
  const styles = { primary: buttonClass, secondary: secondaryButtonClass, danger: dangerButtonClass }[variant];
  return (
    <button type="submit" formAction={formAction} className={cn(styles, className)}>
      {children}
    </button>
  );
}

export function FormGrid({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const grid = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[cols];
  return <div className={cn("grid grid-cols-1 gap-4", grid)}>{children}</div>;
}

export function Divider({ children }: { children?: ReactNode }) {
  return (
    <div className="my-5 flex items-center gap-3">
      <div className="h-px flex-1 bg-line" />
      {children ? <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">{children}</span> : null}
      <div className="h-px flex-1 bg-line" />
    </div>
  );
}
