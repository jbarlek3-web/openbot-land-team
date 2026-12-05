import Link from "next/link";
import type { ReactNode } from "react";
import {
  APPROVAL_STATUS_TONE,
  EVIDENCE_LABEL_TEXT,
  EVIDENCE_STYLES,
  STAGE_LABELS,
  STAGE_TONE,
  type ApprovalStatus,
  type EvidenceLabel,
  type Stage,
} from "@/types/domain";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-3xl wrap-anywhere">
        {eyebrow ? <div className="eyebrow mb-1.5">{eyebrow}</div> : null}
        <h1 className="font-display text-[30px] leading-tight text-ink">{title}</h1>
        {description ? <div className="mt-2 text-sm leading-6 text-ink-soft">{description}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Stat({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "default" | "ochre" | "forest" | "clay";
}) {
  const toneClass = {
    default: "border-line",
    ochre: "border-ochre-300",
    forest: "border-forest-300",
    clay: "border-clay/50",
  }[tone];

  return (
    <div className={cn("card border-l-2 p-4", toneClass)}>
      <div className="eyebrow">{label}</div>
      {/* Orbitron's zero is a slashed square that reads as a checkbox at stat size, so values use mono digits. */}
      <div className="mt-1.5 font-mono text-[24px] font-medium leading-none tabular-nums text-ink">{value}</div>
      {detail ? <div className="mt-2 text-xs leading-5 text-ink-faint">{detail}</div> : null}
    </div>
  );
}

export function Card({
  title,
  eyebrow,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("card overflow-hidden", className)}>
      {title ? (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div>
            {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
            <h2 className="font-display text-[17px] leading-snug text-ink">{title}</h2>
          </div>
          {action}
        </header>
      ) : null}
      <div className={cn("px-4 py-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Chip({ children, tone, className }: { children: ReactNode; tone?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        tone ?? "border-line bg-parchment/60 text-ink-soft",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StageChip({ stage }: { stage: string }) {
  const tone = STAGE_TONE[stage as Stage] ?? "border-line bg-parchment text-ink-soft";
  return <Chip tone={tone}>{STAGE_LABELS[stage as Stage] ?? stage}</Chip>;
}

export function EvidenceChip({ label }: { label: string }) {
  const known = label in EVIDENCE_LABEL_TEXT;
  return (
    <Chip tone={EVIDENCE_STYLES[label as EvidenceLabel] ?? "border-line bg-parchment text-ink-soft"}>
      {known ? EVIDENCE_LABEL_TEXT[label as EvidenceLabel] : label}
    </Chip>
  );
}

export function ApprovalStatusChip({ status }: { status: string }) {
  return (
    <Chip tone={APPROVAL_STATUS_TONE[status as ApprovalStatus] ?? "border-line bg-parchment text-ink-soft"}>
      {status.replaceAll("_", " ")}
    </Chip>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong bg-panel/40 px-6 py-10 text-center">
      <div className="font-display text-lg text-ink">{title}</div>
      {description ? <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-ink-faint">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{value}</dd>
    </div>
  );
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={cn(
        "border-b border-line-strong px-3 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("border-b border-line px-3 py-2.5 align-top text-[13px] text-ink", className)}>{children}</td>;
}

export function Notice({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return (
    <div
      role="status"
      className={cn(
        "mb-5 rounded-md border px-4 py-3 text-sm",
        error ? "border-clay/40 bg-clay/5 text-rust" : "border-forest-300 bg-forest-50 text-forest-800",
      )}
    >
      {error ?? ok}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-forest-700 underline decoration-forest-300 hover:text-forest-900">
      {children}
    </Link>
  );
}

export function Meter({ value, max, tone = "forest" }: { value: number; max: number; tone?: "forest" | "ochre" | "clay" }) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  const bar = { forest: "bg-forest-600", ochre: "bg-ochre-500", clay: "bg-clay" }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-parchment">
      <div className={cn("h-full rounded-full", bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}
