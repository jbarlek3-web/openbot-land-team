import type { Outreach, Qualification, Screening } from "@prisma/client";
import Link from "next/link";
import { addEvidenceAction, advanceStageAction, scoreLeadAction, screenLeadAction } from "../parcels.actions";
import { requestOutreachApprovalAction, recordOutreachAction } from "@/features/outreach/outreach.actions";
import { FATAL_FLAWS, TRACK_FIT_CRITERIA, type ScreenCheck, type ScreenStatus } from "@/features/screening/screening";
import { SCORECARD, SCORECARD_POINTS, type CriterionStatus, type ScoreEntry } from "@/features/qualification/qualification";
import {
  CHANNELS,
  CHANNEL_LABELS,
  EVIDENCE_LABELS,
  EVIDENCE_LABEL_TEXT,
  STAGE_LABELS,
  type EvidenceLabel,
  type Stage,
  type Track,
} from "@/types/domain";
import { formatDate, formatDateTime, titleCase } from "@/lib/utils";
import { Chip, EvidenceChip, Table, Td, Th, THead, TBody, Tr } from "@/components/ui/primitives";
import { Field, FormGrid, SubmitButton, inputClass, selectClass, textareaClass } from "@/components/ui/form";

function parseChecklist(json: string): { fatalFlaws: ScreenCheck[]; trackFit: ScreenCheck[] } {
  try {
    const parsed = JSON.parse(json) as { fatalFlaws?: ScreenCheck[]; trackFit?: ScreenCheck[] };
    return { fatalFlaws: parsed.fatalFlaws ?? [], trackFit: parsed.trackFit ?? [] };
  } catch {
    return { fatalFlaws: [], trackFit: [] };
  }
}

function statusSelect(name: string, value: ScreenStatus) {
  return (
    <select name={name} defaultValue={value} className={selectClass} aria-label={name}>
      <option value="unknown">Unknown</option>
      <option value="clear">Clear</option>
      <option value="flag">Flag</option>
    </select>
  );
}

export function ScreeningForm({ leadId, parcelKey, track, latest }: { leadId: string; parcelKey: string; track: Track; latest?: Screening }) {
  const checklist = latest ? parseChecklist(latest.checklistJson) : { fatalFlaws: [], trackFit: [] };
  const fatalValue = (key: string) => checklist.fatalFlaws.find((check) => check.key === key)?.status ?? "unknown";
  const fitValue = (key: string) => checklist.trackFit.find((check) => check.key === key)?.status ?? "unknown";

  return (
    <form action={screenLeadAction} className="space-y-4">
      <input type="hidden" name="leadId" value={leadId} />
      <input type="hidden" name="parcelKey" value={parcelKey} />
      <div>
        <div className="eyebrow mb-2">Fatal flaws</div>
        <div className="space-y-2">
          {FATAL_FLAWS.map((check) => (
            <div key={check.key} className="grid grid-cols-[1fr_130px] items-center gap-3">
              <div>
                <div className="text-[13px] text-ink">{check.label}</div>
                <div className="text-[11px] leading-4 text-ink-faint">{check.guidance}</div>
              </div>
              {statusSelect(`fatal:${check.key}`, fatalValue(check.key))}
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="eyebrow mb-2">Track fit — {titleCase(track)}</div>
        <div className="space-y-2">
          {TRACK_FIT_CRITERIA[track].map((check) => (
            <div key={check.key} className="grid grid-cols-[1fr_130px] items-center gap-3">
              <div>
                <div className="text-[13px] text-ink">{check.label}</div>
                <div className="text-[11px] leading-4 text-ink-faint">{check.guidance}</div>
              </div>
              {statusSelect(`fit:${check.key}`, fitValue(check.key))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <SubmitButton variant="secondary">Save screen</SubmitButton>
        <span className="text-[11px] text-ink-faint">Any flag passes the lead; any unknown holds it for named evidence.</span>
      </div>
    </form>
  );
}

function criterionSelect(key: string, status: CriterionStatus) {
  return (
    <select name={`score:${key}`} defaultValue={status} className={`${selectClass} w-32`} aria-label={key}>
      <option value="met">Met</option>
      <option value="missing">Missing</option>
      <option value="conflict">Conflict</option>
    </select>
  );
}

export function QualificationForm({ leadId, parcelKey, latest }: { leadId: string; parcelKey: string; latest?: Qualification }) {
  let entries: ScoreEntry[] = [];
  if (latest) {
    try {
      entries = JSON.parse(latest.itemsJson) as ScoreEntry[];
    } catch {
      entries = [];
    }
  }
  const value = (key: string) => entries.find((entry) => entry.criterionKey === key)?.status ?? "missing";

  return (
    <form action={scoreLeadAction} className="space-y-4">
      <input type="hidden" name="leadId" value={leadId} />
      <input type="hidden" name="parcelKey" value={parcelKey} />
      <p className="text-[13px] leading-6 text-ink-soft">
        {SCORECARD_POINTS} points available. Only present evidence scores; anything missing is named on the result. The score ranks work — it
        never approves contact, price or contract.
      </p>
      <div className="space-y-4">
        {SCORECARD.map((category) => (
          <div key={category.key} className="rounded-md border border-line bg-panel/40">
            <div className="flex items-center justify-between border-b border-line px-3 py-2">
              <span className="text-[13px] font-medium text-ink">{category.label}</span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{category.points} pts</span>
            </div>
            <div className="divide-y divide-line">
              {category.criteria.map((criterion) => (
                <div key={criterion.key} className="grid grid-cols-[1fr_128px] items-center gap-3 px-3 py-2">
                  <div>
                    <div className="text-[13px] text-ink">{criterion.label}</div>
                    <div className="text-[11px] leading-4 text-ink-faint">{criterion.evidence}</div>
                  </div>
                  {criterionSelect(criterion.key, value(criterion.key) as CriterionStatus)}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <SubmitButton variant="secondary">Save score</SubmitButton>
    </form>
  );
}

export function EvidenceForm({ parcelId, parcelKey }: { parcelId: string; parcelKey: string }) {
  return (
    <form action={addEvidenceAction} className="mt-4 space-y-3 border-t border-line pt-4">
      <input type="hidden" name="entityType" value="parcel" />
      <input type="hidden" name="entityId" value={parcelId} />
      <input type="hidden" name="parcelKey" value={parcelKey} />
      <FormGrid cols={3}>
        <Field label="Field" htmlFor="evidence-field">
          <input id="evidence-field" name="field" required placeholder="e.g. zoning indication" className={inputClass} />
        </Field>
        <Field label="Label" htmlFor="evidence-label">
          <select id="evidence-label" name="label" defaultValue="unverified" className={selectClass}>
            {EVIDENCE_LABELS.map((label) => (
              <option key={label} value={label}>
                {EVIDENCE_LABEL_TEXT[label]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Source name" htmlFor="evidence-source">
          <input id="evidence-source" name="sourceName" placeholder="Verified labels require a source" className={inputClass} />
        </Field>
        <Field label="Source date" htmlFor="evidence-date">
          <input id="evidence-date" name="sourceDate" type="date" className={inputClass} />
        </Field>
        <Field label="Note" htmlFor="evidence-note" className="sm:col-span-2">
          <input id="evidence-note" name="note" placeholder="What this source does and does not prove" className={inputClass} />
        </Field>
      </FormGrid>
      <SubmitButton variant="secondary">Record evidence</SubmitButton>
    </form>
  );
}

export function AdvanceStageForm({
  leadId,
  parcelKey,
  stage,
  nextStages,
}: {
  leadId: string;
  parcelKey: string;
  stage: Stage;
  nextStages: Stage[];
}) {
  if (nextStages.length === 0) return <p className="text-sm text-ink-faint">This lead is in a terminal stage.</p>;
  return (
    <form action={advanceStageAction} className="space-y-3">
      <input type="hidden" name="leadId" value={leadId} />
      <input type="hidden" name="parcelKey" value={parcelKey} />
      <Field label={`Advance from ${STAGE_LABELS[stage]}`} htmlFor="toStage">
        <select id="toStage" name="toStage" className={selectClass} defaultValue="">
          <option value="" disabled>
            Choose the next stage
          </option>
          {nextStages.map((next) => (
            <option key={next} value={next}>
              {STAGE_LABELS[next]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Note" htmlFor="stage-note">
        <input id="stage-note" name="note" placeholder="Why this move is justified" className={inputClass} />
      </Field>
      <SubmitButton variant="secondary">Advance stage</SubmitButton>
      <p className="text-[11px] leading-4 text-ink-faint">
        Price and outreach stages refuse without an approved gate; every move is written to the audit log.
      </p>
    </form>
  );
}

const OUTREACH_STATUS_TONE: Record<string, string> = {
  queued: "border-ochre-300 bg-ochre-50 text-ochre-700",
  sent: "border-forest-300 bg-forest-50 text-forest-800",
  not_sent: "border-line bg-parchment text-ink-soft",
};

export function OutreachPanel({
  leadId,
  parcelKey,
  recordClass,
  outreach,
  approved,
}: {
  leadId: string;
  parcelKey: string;
  recordClass: string;
  outreach: Outreach[];
  approved: boolean;
}) {
  if (recordClass === "sample") {
    return (
      <div className="rounded-md border border-ochre-300 bg-ochre-50/60 px-4 py-3 text-[13px] leading-6 text-ochre-800">
        Sample records cannot be queued or contacted, even with an approval. Use a live record to exercise outreach.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form action={requestOutreachApprovalAction} className="space-y-3">
        <input type="hidden" name="leadId" value={leadId} />
        <input type="hidden" name="parcelKey" value={parcelKey} />
        <FormGrid cols={2}>
          <Field label="Campaign ID" htmlFor="campaignId">
            <input id="campaignId" name="campaignId" required placeholder="e.g. DAUPHIN-RURAL-2026Q1" className={`${inputClass} font-mono`} />
          </Field>
          <Field label="Channel" htmlFor="channel">
            <select id="channel" name="channel" defaultValue="letter" className={selectClass}>
              {CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {CHANNEL_LABELS[channel]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Copy version" htmlFor="copyVersion">
            <input id="copyVersion" name="copyVersion" required placeholder="e.g. owner-letter-v1" className={inputClass} />
          </Field>
          <Field label="Sender identity" htmlFor="senderIdentity">
            <input id="senderIdentity" name="senderIdentity" required defaultValue="J. Barlek, Shadow Solutions" className={inputClass} />
          </Field>
        </FormGrid>
        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton variant="secondary">Request outreach approval</SubmitButton>
          {approved ? <Chip tone="border-forest-300 bg-forest-50 text-forest-800">Approved gate on file</Chip> : null}
        </div>
      </form>

      {approved ? (
        <form action={recordOutreachAction} className="flex flex-wrap items-end gap-3 rounded-md border border-line bg-panel/40 px-3 py-3">
          <input type="hidden" name="leadId" value={leadId} />
          <input type="hidden" name="parcelKey" value={parcelKey} />
          <input type="hidden" name="channel" value="letter" />
          <input type="hidden" name="senderIdentity" value="J. Barlek, Shadow Solutions" />
          <Field label="Campaign ID" htmlFor="record-campaign">
            <input id="record-campaign" name="campaignId" required className={inputClass} />
          </Field>
          <Field label="Copy version" htmlFor="record-copy">
            <input id="record-copy" name="copyVersion" required className={inputClass} />
          </Field>
          <SubmitButton>Queue outreach record</SubmitButton>
        </form>
      ) : null}

      {outreach.length > 0 ? (
        <Table>
          <THead>
            <Tr>
              <Th>Record</Th>
              <Th>Campaign</Th>
              <Th>Channel</Th>
              <Th>Status</Th>
              <Th>Gate</Th>
            </Tr>
          </THead>
          <TBody>
            {outreach.map((row) => (
              <Tr key={row.outreachId}>
                <Td className="font-mono text-xs">{row.outreachId}</Td>
                <Td className="text-xs">
                  {row.campaignId} · {row.copyVersion}
                </Td>
                <Td className="text-xs">{CHANNEL_LABELS[row.channel as keyof typeof CHANNEL_LABELS] ?? row.channel}</Td>
                <Td>
                  <Chip tone={OUTREACH_STATUS_TONE[row.deliveryStatus] ?? OUTREACH_STATUS_TONE.not_sent}>{row.deliveryStatus.replaceAll("_", " ")}</Chip>
                </Td>
                <Td className="text-xs text-ink-faint">{row.approvalId ?? "—"}</Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      ) : (
        <p className="text-sm text-ink-faint">No outreach records. Request approval before any contact.</p>
      )}
    </div>
  );
}

export function EvidenceRows({
  rows,
}: {
  rows: { id: string; field: string; label: string; sourceName: string | null; sourceDate: Date | null; note: string | null; createdAt: Date }[];
}) {
  if (rows.length === 0) return <p className="text-sm text-ink-faint">No evidence yet.</p>;
  return (
    <Table>
      <THead>
        <Tr>
          <Th>Field</Th>
          <Th>Label</Th>
          <Th>Source</Th>
          <Th>Date</Th>
          <Th>Note</Th>
        </Tr>
      </THead>
      <TBody>
        {rows.map((row) => (
          <Tr key={row.id}>
            <Td className="text-xs">{row.field}</Td>
            <Td>
              <EvidenceChip label={row.label} />
            </Td>
            <Td className="max-w-52 truncate text-xs text-ink-soft">{row.sourceName ?? "—"}</Td>
            <Td className="whitespace-nowrap text-xs text-ink-faint">{row.sourceDate ? formatDate(row.sourceDate) : "—"}</Td>
            <Td className="max-w-64 text-xs text-ink-faint">{row.note ?? "—"}</Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}

export function latestLabels(labels: string[]): EvidenceLabel[] {
  return labels.filter((label): label is EvidenceLabel => EVIDENCE_LABELS.includes(label as EvidenceLabel));
}

export function formatWhen(value: Date | null | undefined): string {
  return value ? formatDateTime(value) : "—";
}

export function ParcelLink({ parcelKey }: { parcelKey: string }) {
  return (
    <Link href={`/parcels/${parcelKey}`} className="font-mono text-xs text-forest-800 underline decoration-forest-200">
      {parcelKey}
    </Link>
  );
}
