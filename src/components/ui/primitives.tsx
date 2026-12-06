import type { ReactNode } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Card as AstryxCard } from "@astryxdesign/core/Card";
import { EmptyState as AstryxEmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import {
  Table as AstryxTable,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { EVIDENCE_LABEL_TEXT, STAGE_LABELS, type ApprovalStatus, type EvidenceLabel, type Stage } from "@/types/domain";
import { cn } from "@/lib/utils";

/*
 * Shared page primitives, built on Astryx. The exported names and props are
 * unchanged from the pre-Astryx versions so every page migrates with them.
 */

export type BadgeVariant =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "error"
  | "blue"
  | "cyan"
  | "green"
  | "orange"
  | "pink"
  | "purple"
  | "red"
  | "teal"
  | "yellow";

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
    <HStack gap={4} vAlign="end" justify="between" wrap="wrap" paddingBlockEnd={6}>
      <VStack gap={1.5} maxWidth="48rem">
        {eyebrow ? (
          <Text type="supporting" color="secondary">
            {eyebrow}
          </Text>
        ) : null}
        <Heading level={1}>{title}</Heading>
        {description ? (
          <Text type="body" color="secondary" as="div">
            {description}
          </Text>
        ) : null}
      </VStack>
      {actions ? (
        <HStack gap={2} wrap="wrap" vAlign="center">
          {actions}
        </HStack>
      ) : null}
    </HStack>
  );
}

const STAT_TONE: Record<"default" | "ochre" | "forest" | "clay", "default" | "yellow" | "green" | "red"> = {
  default: "default",
  ochre: "yellow",
  forest: "green",
  clay: "red",
};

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
  return (
    <AstryxCard variant={STAT_TONE[tone]} padding={4}>
      <VStack gap={1.5}>
        <Text type="supporting" color="secondary">
          {label}
        </Text>
        <Text size="2xl" weight="semibold" hasTabularNumbers>
          {value}
        </Text>
        {detail ? (
          <Text type="supporting" color="secondary" as="div">
            {detail}
          </Text>
        ) : null}
      </VStack>
    </AstryxCard>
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
    <AstryxCard padding={0} className={cn("overflow-hidden", className)}>
      {title ? (
        <HStack gap={2} justify="between" vAlign="center" wrap="wrap" paddingInline={4} paddingBlock={3} className="border-b border-line">
          <VStack gap={0.5}>
            {eyebrow ? (
              <Text type="supporting" color="secondary">
                {eyebrow}
              </Text>
            ) : null}
            <Heading level={4} accessibilityLevel={2}>
              {title}
            </Heading>
          </VStack>
          {action}
        </HStack>
      ) : null}
      <div className={cn("px-4 py-4", bodyClassName)}>{children}</div>
    </AstryxCard>
  );
}

/** Map a legacy Tailwind tone string (or palette word) to the nearest Badge variant. */
export function badgeVariantFromTone(tone: string | undefined): BadgeVariant {
  const value = tone ?? "";
  if (/forest|emerald|green|lime/.test(value)) return "success";
  if (/ochre|amber|yellow/.test(value)) return "warning";
  if (/clay|rust|rose|red/.test(value)) return "error";
  if (/sky|blue|indigo/.test(value)) return "info";
  if (/teal/.test(value)) return "teal";
  if (/cyan/.test(value)) return "cyan";
  if (/violet|fuchsia|purple/.test(value)) return "purple";
  if (/orange/.test(value)) return "orange";
  return "neutral";
}

/**
 * Status label. `variant` is preferred; `tone` (a legacy class string) is
 * still accepted and mapped, so existing pages keep their meaning.
 */
export function Chip({
  children,
  tone,
  variant,
  className,
}: {
  children: ReactNode;
  tone?: string;
  variant?: BadgeVariant;
  className?: string;
}) {
  return <Badge variant={variant ?? badgeVariantFromTone(tone)} label={children} className={className} />;
}

const STAGE_VARIANT: Record<Stage, BadgeVariant> = {
  found: "neutral",
  screened: "info",
  hold: "warning",
  pass: "neutral",
  outreach_approved: "success",
  contacted: "success",
  responded: "success",
  qualified: "green",
  underwriting: "blue",
  presented: "purple",
  offer_approved: "teal",
  under_contract: "cyan",
  feasibility: "cyan",
  entitlement: "blue",
  construction: "orange",
  disposition: "pink",
  closed: "success",
  lost: "error",
};

export function StageChip({ stage }: { stage: string }) {
  return <Badge variant={STAGE_VARIANT[stage as Stage] ?? "neutral"} label={STAGE_LABELS[stage as Stage] ?? stage} />;
}

const EVIDENCE_VARIANT: Record<EvidenceLabel, BadgeVariant> = {
  verified: "success",
  indicated: "green",
  inference: "yellow",
  working_assumption: "warning",
  reverse_engineered_estimate: "orange",
  unverified: "pink",
  stale: "neutral",
  conflicting: "error",
  missing: "neutral",
};

export function EvidenceChip({ label }: { label: string }) {
  const known = label in EVIDENCE_LABEL_TEXT;
  return (
    <Badge
      variant={EVIDENCE_VARIANT[label as EvidenceLabel] ?? "neutral"}
      label={known ? EVIDENCE_LABEL_TEXT[label as EvidenceLabel] : label}
    />
  );
}

const APPROVAL_VARIANT: Record<ApprovalStatus, BadgeVariant> = {
  draft: "neutral",
  pending: "warning",
  approved: "success",
  approved_with_conditions: "teal",
  rejected: "error",
  expired: "neutral",
  superseded: "neutral",
};

export function ApprovalStatusChip({ status }: { status: string }) {
  return <Badge variant={APPROVAL_VARIANT[status as ApprovalStatus] ?? "neutral"} label={status.replaceAll("_", " ")} />;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <AstryxEmptyState title={title} description={description} actions={action} />;
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt>
        <Text type="supporting" color="secondary">
          {label}
        </Text>
      </dt>
      <dd className="mt-0.5">
        <Text type="body" as="div">
          {value}
        </Text>
      </dd>
    </div>
  );
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <AstryxTable density="balanced" hasHover>
        {children}
      </AstryxTable>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return <TableHeader>{children}</TableHeader>;
}

export function TBody({ children }: { children: ReactNode }) {
  return <TableBody>{children}</TableBody>;
}

export function Tr({ children, className }: { children: ReactNode; className?: string }) {
  return <TableRow className={className}>{children}</TableRow>;
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <TableHeaderCell scope="col" className={className}>
      {children}
    </TableHeaderCell>
  );
}

export function Td({ children, className, colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) {
  return (
    <TableCell className={className} colSpan={colSpan}>
      {children}
    </TableCell>
  );
}

export function Notice({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return (
    <div className="mb-5" role="status">
      <Banner status={error ? "error" : "success"} title={error ?? ok} collapsible={false} />
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href}>{children}</Link>;
}

const METER_VARIANT = { forest: "success", ochre: "warning", clay: "error" } as const;

export function Meter({ value, max, tone = "forest" }: { value: number; max: number; tone?: "forest" | "ochre" | "clay" }) {
  return <ProgressBar label="Progress" isLabelHidden value={Math.max(0, Math.min(value, max))} max={max > 0 ? max : 1} variant={METER_VARIANT[tone]} />;
}
