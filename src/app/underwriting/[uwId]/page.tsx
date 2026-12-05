import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { getUnderwriting } from "@/features/underwriting/underwriting.service";
import { getApproval } from "@/features/approvals/approvals.service";
import { decideApprovalAction } from "@/features/approvals/approvals.actions";
import {
  createOfferAction,
  markPresentedAction,
  requestPriceApprovalAction,
} from "@/features/underwriting/underwriting.actions";
import { MODEL_NAME, PRODUCT_LABELS, runSensitivity, type UnderwritingInputs } from "@/features/underwriting/underwriting";
import { TRACK_LABELS, type Track } from "@/types/domain";
import { formatDate, formatMoney, formatPct } from "@/lib/utils";
import {
  ApprovalStatusChip,
  Card,
  Chip,
  EvidenceChip,
  KeyValue,
  Notice,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/ui/primitives";
import {
  Field,
  FormGrid,
  SubmitButton,
  buttonClass,
  dangerButtonClass,
  inputClass,
  secondaryButtonClass,
  selectClass,
  textareaClass,
} from "@/components/ui/form";
import { readParam, type SearchParams } from "@/lib/action-result";

export const dynamic = "force-dynamic";

const SEVERITY_TONE: Record<string, string> = {
  blocking: "border-clay/40 bg-clay/5 text-rust",
  warning: "border-ochre-300 bg-ochre-50 text-ochre-800",
  info: "border-line bg-parchment/60 text-ink-soft",
};

function decisionButton(label: string, decision: string, className: string) {
  return (
    <button type="submit" name="decision" value={decision} className={className}>
      {label}
    </button>
  );
}

export default async function UnderwritingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ uwId: string }>;
  searchParams: SearchParams;
}) {
  const { uwId } = await params;
  const sp = await searchParams;
  const view = await getUnderwriting(decodeURIComponent(uwId));
  if (!view) notFound();

  const inputs: UnderwritingInputs = view.inputs;
  const outputs = view.outputs;
  const guardrails = outputs.guardrails ?? [];
  const sensitivity = inputs.products?.length ? runSensitivity(inputs) : [];
  const approval = view.approvalId ? await getApproval(view.approvalId) : null;
  const offers = await db.offer.findMany({ where: { underwritingId: view.id }, orderBy: { createdAt: "desc" } });
  const lead = view.leadId ? await db.lead.findUnique({ where: { leadId: view.leadId }, select: { stage: true, leadId: true } }) : null;
  const canOffer = approval?.status === "approved" || approval?.status === "approved_with_conditions";
  const scope = approval?.scope ?? {};

  return (
    <div className="space-y-6">
      <Notice ok={readParam(sp, "ok")} error={readParam(sp, "error")} />

      <PageHeader
        eyebrow={`${MODEL_NAME} · ${view.track.replaceAll("_", " ")}`}
        title={<span className="font-mono text-[26px]">{view.uwId}</span>}
        description={
          <>
            Packet for{" "}
            <Link href={`/parcels/${view.parcelKey}`} className="font-mono text-forest-800 underline decoration-forest-200">
              {view.parcelKey}
            </Link>
            . Recommendation: {view.recommendation}. Stored model inputs and guardrails travel with this record.
          </>
        }
        actions={
          <>
            <Chip tone={view.presentable ? "border-forest-300 bg-forest-50 text-forest-800" : "border-ochre-300 bg-ochre-50 text-ochre-700"}>
              {view.presentable ? "Presentable" : `${outputs.blockingCount ?? 0} blocking item(s)`}
            </Chip>
            {lead ? <Chip tone="border-line bg-parchment/60 text-ink-soft">Lead stage: {lead.stage.replaceAll("_", " ")}</Chip> : null}
            <OpenThreadButton
              underwritingId={view.id}
              redirectTo={`/underwriting/${encodeURIComponent(view.uwId)}`}
              label="Message about this deal"
            />
            <Link href={`/parcels/${view.parcelKey}`} className={secondaryButtonClass}>
              Open parcel
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3 lg:grid-cols-4">
        <KeyValue label="Finished-lot value" value={<span className="font-display text-xl">{formatMoney(outputs.finishedLotValue)}</span>} />
        <KeyValue label="Hard + soft" value={<span className="font-display text-xl">{formatMoney((outputs.hardTotal ?? 0) + (outputs.softTotal ?? 0))}</span>} />
        <KeyValue label="Target profit" value={<span className="font-display text-xl">{formatMoney(outputs.targetProfit)}</span>} />
        <KeyValue
          label="Residual land value"
          value={<span className="font-display text-xl text-forest-800">{formatMoney(outputs.maxRawLandOffer)}</span>}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card eyebrow="Result" title="Residual build-up">
            <Table>
              <tbody>
                <Row label="Gross home revenue" value={formatMoney(outputs.grossRevenue)} />
                <Row label="Finished-lot value" value={formatMoney(outputs.finishedLotValue)} note={`${formatMoney(outputs.finishedLotValuePerLot)} per lot`} />
                <Row label="Hard costs" value={`(${formatMoney(outputs.hardTotal)})`} />
                <Row label="Soft costs" value={`(${formatMoney(outputs.softTotal)})`} />
                <Row label="Selling costs" value={`(${formatMoney(outputs.sellingTotal)})`} />
                <Row label="Contingency" value={`(${formatMoney(outputs.contingency)})`} />
                <Row label="Target profit" value={`(${formatMoney(outputs.targetProfit)})`} />
                <Row label="Maximum raw-land offer" value={formatMoney(outputs.maxRawLandOffer)} strong />
                <Row label="Per lot" value={formatMoney(outputs.maxRawLandOfferPerLot)} />
                <Row label="Finished-lot margin" value={formatPct(outputs.finishedLotMarginPct)} />
              </tbody>
            </Table>
          </Card>

          <Card eyebrow="Guardrails" title="Model checks">
            {guardrails.length === 0 ? (
              <p className="text-sm text-ink-soft">No guardrail triggered.</p>
            ) : (
              <ul className="space-y-2">
                {guardrails.map((guardrail) => (
                  <li key={guardrail.code} className={`rounded-md border px-3 py-2 text-[13px] leading-5 ${SEVERITY_TONE[guardrail.severity] ?? SEVERITY_TONE.info}`}>
                    <span className="font-mono text-[10px] uppercase tracking-wider">{guardrail.severity} · {guardrail.code}</span>
                    <div className="mt-0.5">{guardrail.message}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card eyebrow="Revenue" title="Product lines">
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Lots</Th>
                  <Th>Avg price</Th>
                  <Th>Ratio</Th>
                  <Th>Finished value</Th>
                  <Th>Evidence</Th>
                </tr>
              </thead>
              <tbody>
                {(inputs.products ?? []).map((product) => {
                  const result = outputs.products?.find((line) => line.productClass === product.productClass);
                  return (
                    <tr key={product.id}>
                      <Td className="text-xs">{PRODUCT_LABELS[product.productClass]}</Td>
                      <Td className="text-xs">{product.lotCount}</Td>
                      <Td className="text-xs">{formatMoney(product.avgSellingPrice)}</Td>
                      <Td className="text-xs">{formatPct(product.finishedLotRatio)}</Td>
                      <Td className="text-xs">{formatMoney(result?.finishedLotValue)}</Td>
                      <Td>
                        <EvidenceChip label={product.evidenceLabel} />
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>

          <Card eyebrow="Assumptions" title="Cost evidence">
            <Table>
              <thead>
                <tr>
                  <Th>Line</Th>
                  <Th>Amount</Th>
                  <Th>Label</Th>
                </tr>
              </thead>
              <tbody>
                {[...(inputs.hardCosts ?? []), ...(inputs.softCosts ?? [])].map((line) => (
                  <tr key={line.id}>
                    <Td className="text-xs">{line.label}</Td>
                    <Td className="text-xs">{formatMoney(line.amount)}</Td>
                    <Td>
                      <EvidenceChip label={line.evidenceLabel} />
                    </Td>
                  </tr>
                ))}
                <tr>
                  <Td className="text-xs">Selling costs (commission, transfer, closing, auction)</Td>
                  <Td className="text-xs">
                    {formatPct(inputs.selling?.commissionPct)} + {formatPct(inputs.selling?.transferTaxPct)} + {formatPct(inputs.selling?.closingPct)}
                  </Td>
                  <Td>
                    <EvidenceChip label={inputs.selling?.evidenceLabel ?? "unverified"} />
                  </Td>
                </tr>
              </tbody>
            </Table>
          </Card>

          <Card eyebrow="Stress" title="Sensitivity">
            <Table>
              <thead>
                <tr>
                  <Th>Case</Th>
                  <Th>Change</Th>
                  <Th>Residual</Th>
                  <Th>Presentable</Th>
                </tr>
              </thead>
              <tbody>
                {sensitivity.map((item) => (
                  <tr key={item.key}>
                    <Td className="text-xs font-medium">{item.label}</Td>
                    <Td className="text-xs text-ink-soft">{item.change}</Td>
                    <Td className="text-xs">{formatMoney(item.maxRawLandOffer)}</Td>
                    <Td className="text-xs">{item.presentable ? "Yes" : "No"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>

        <div className="space-y-5">
          <Card eyebrow="Human gate" title="Price or terms">
            {approval ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-ink">{approval.approvalId}</span>
                  <ApprovalStatusChip status={approval.status} />
                </div>
                <dl className="grid grid-cols-2 gap-3 text-[13px]">
                  <KeyValue label="Price" value={formatMoney(Number(scope.price ?? 0))} />
                  <KeyValue label="Expires" value={formatDate(approval.expiresAt)} />
                  <KeyValue label="Speaker" value={String(scope.speaker ?? "—")} />
                  <KeyValue label="Requested" value={formatDate(approval.createdAt)} />
                </dl>
                {scope.terms ? <p className="rounded-md bg-parchment/60 px-3 py-2 text-[12px] leading-5 text-ink-soft">{String(scope.terms)}</p> : null}
                {approval.conditions ? (
                  <p className="rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-[12px] leading-5 text-teal-900">
                    Conditions: {approval.conditions}
                  </p>
                ) : null}
                {approval.status === "pending" ? (
                  <form action={decideApprovalAction} className="space-y-2 border-t border-line pt-3">
                    <input type="hidden" name="approvalId" value={approval.approvalId} />
                    <input type="hidden" name="redirectTo" value={`/underwriting/${view.uwId}`} />
                    <Field label="Conditions (required for conditional approval)" htmlFor="conditions">
                      <textarea id="conditions" name="conditions" rows={2} className={textareaClass} />
                    </Field>
                    <Field label="Expires" htmlFor="expiresAt">
                      <input id="expiresAt" name="expiresAt" type="date" className={inputClass} />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      {decisionButton("Approve", "approved", buttonClass)}
                      {decisionButton("Approve with conditions", "approved_with_conditions", secondaryButtonClass)}
                      {decisionButton("Reject", "rejected", dangerButtonClass)}
                    </div>
                  </form>
                ) : null}
              </div>
            ) : (
              <form action={requestPriceApprovalAction} className="space-y-3">
                <input type="hidden" name="uwId" value={view.uwId} />
                <Field label="Recommended price ($)" htmlFor="price">
                  <input
                    id="price"
                    name="price"
                    type="number"
                    min="1"
                    step="1000"
                    required
                    defaultValue={Math.max(0, Math.floor(outputs.maxRawLandOffer ?? 0))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Terms" htmlFor="terms">
                  <textarea
                    id="terms"
                    name="terms"
                    rows={3}
                    required
                    defaultValue="60-day feasibility period, 5% deposit, title and survey contingencies, seller authority evidence required."
                    className={textareaClass}
                  />
                </Field>
                <FormGrid cols={2}>
                  <Field label="Expiration" htmlFor="expirationDate">
                    <input id="expirationDate" name="expirationDate" type="date" className={inputClass} />
                  </Field>
                  <Field label="Speaker" htmlFor="speaker">
                    <input id="speaker" name="speaker" required defaultValue="J. Barlek" className={inputClass} />
                  </Field>
                </FormGrid>
                {!view.presentable ? (
                  <label className="flex items-start gap-2 text-[12px] leading-5 text-ink-soft">
                    <input type="checkbox" name="acknowledgeBlockers" className="mt-0.5 size-4 rounded border-line-strong" />
                    I acknowledge the blocking model items and still want a decision on this exact price and terms.
                  </label>
                ) : null}
                <SubmitButton>Request J. Barlek decision</SubmitButton>
                <p className="text-[11px] leading-4 text-ink-faint">Nothing may be quoted to a seller, broker or builder until this gate is approved.</p>
              </form>
            )}
          </Card>

          {view.presentable && lead?.stage === "underwriting" ? (
            <Card eyebrow="Presentation" title="Mark packet presented">
              <form action={markPresentedAction}>
                <input type="hidden" name="uwId" value={view.uwId} />
                <SubmitButton variant="secondary">Mark presented to J. Barlek</SubmitButton>
              </form>
            </Card>
          ) : null}

          <Card eyebrow="Offer" title="Record an approved offer">
            {!canOffer ? (
              <p className="text-[13px] leading-6 text-ink-soft">
                An approved price gate for this exact price, terms and speaker is required before an offer can be recorded.
              </p>
            ) : (
              <form action={createOfferAction} className="space-y-3">
                <input type="hidden" name="uwId" value={view.uwId} />
                <Field label="Price ($)" htmlFor="offer-price">
                  <input id="offer-price" name="price" type="number" min="1" step="1000" required defaultValue={Number(scope.price ?? 0)} className={inputClass} />
                </Field>
                <Field label="Terms" htmlFor="offer-terms">
                  <textarea id="offer-terms" name="terms" rows={3} required defaultValue={String(scope.terms ?? "")} className={textareaClass} />
                </Field>
                <FormGrid cols={2}>
                  <Field label="Structure" htmlFor="structure">
                    <select id="structure" name="structure" defaultValue="purchase" className={selectClass}>
                      <option value="purchase">Purchase</option>
                      <option value="option">Option</option>
                      <option value="loi">LOI</option>
                    </select>
                  </Field>
                  <Field label="Expiration" htmlFor="offer-expiration">
                    <input id="offer-expiration" name="expirationDate" type="date" className={inputClass} />
                  </Field>
                </FormGrid>
                <Field label="Speaker" htmlFor="offer-speaker">
                  <input id="offer-speaker" name="speaker" required defaultValue={String(scope.speaker ?? "J. Barlek")} className={inputClass} />
                </Field>
                <SubmitButton>Record offer (not communicated)</SubmitButton>
              </form>
            )}

            {offers.length > 0 ? (
              <ul className="mt-4 space-y-2 border-t border-line pt-3">
                {offers.map((offer) => (
                  <li key={offer.offerId} className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="font-mono text-xs text-ink">{offer.offerId}</span>
                    <span>{formatMoney(offer.price)}</span>
                    <span className="text-[11px] text-ink-faint">{offer.result.replaceAll("_", " ")}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card eyebrow="Record" title="Packet details">
            <dl className="grid grid-cols-2 gap-3">
              <KeyValue label="Model" value="Residual land value" />
              <KeyValue label="Version" value="1.0.0" />
              <KeyValue label="Track" value={TRACK_LABELS[view.track as Track]} />
              <KeyValue label="Created" value={formatDate(view.createdAt)} />
              <KeyValue label="Reviewer" value="budget-analyst" />
              <KeyValue label="Lots" value={String(outputs.lotCount ?? 0)} />
            </dl>
          </Card>
        </div>
      </div>

      <Link href="/underwriting" className={secondaryButtonClass}>
        Back to packets
      </Link>
    </div>
  );
}

function Row({ label, value, note, strong = false }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <tr className={strong ? "bg-forest-50/50" : undefined}>
      <Td className={`text-xs ${strong ? "font-medium text-ink" : "text-ink-soft"}`}>
        {label}
        {note ? <span className="ml-1 text-[11px] text-ink-faint">{note}</span> : null}
      </Td>
      <Td className={`text-right text-xs ${strong ? "font-medium text-forest-800" : ""}`}>{value}</Td>
    </tr>
  );
}
import { OpenThreadButton } from "@/features/messages/components/OpenThreadButton";
