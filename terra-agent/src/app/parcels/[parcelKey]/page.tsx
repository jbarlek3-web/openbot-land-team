import Link from "next/link";
import { notFound } from "next/navigation";
import { allowedNextStages, getParcelDetail } from "@/features/parcels/parcels.service";
import { hasUsableApproval } from "@/features/approvals/approvals.service";
import {
  AdvanceStageForm,
  EvidenceForm,
  EvidenceRows,
  OutreachPanel,
  QualificationForm,
  ScreeningForm,
  formatWhen,
} from "@/features/parcels/components/forms";
import {
  APPROVAL_STATUS_TONE,
  AUTHORITY_LABELS,
  PERMISSION_LABELS,
  TRACK_LABELS,
  type AuthorityStatus,
  type PermissionStatus,
  type Stage,
  type Track,
} from "@/types/domain";
import { formatAcres, formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import {
  ApprovalStatusChip,
  Card,
  Chip,
  EmptyState,
  EvidenceChip,
  KeyValue,
  Notice,
  PageHeader,
  StageChip,
  Table,
  Td,
  Th,
} from "@/components/ui/primitives";
import { buttonClass, secondaryButtonClass } from "@/components/ui/form";
import { readParam, type SearchParams } from "@/lib/action-result";

export const dynamic = "force-dynamic";

function residualOf(json: string): number | null {
  try {
    const parsed = JSON.parse(json) as { maxRawLandOffer?: number };
    return typeof parsed.maxRawLandOffer === "number" ? parsed.maxRawLandOffer : null;
  } catch {
    return null;
  }
}

export default async function ParcelPage({
  params,
  searchParams,
}: {
  params: Promise<{ parcelKey: string }>;
  searchParams: SearchParams;
}) {
  const { parcelKey } = await params;
  const sp = await searchParams;
  const detail = await getParcelDetail(decodeURIComponent(parcelKey));
  if (!detail) notFound();

  const { parcel, tasks, approvals, activity } = detail;
  const lead = parcel.leads[0];
  if (!lead) notFound();

  const track = lead.track as Track;
  const stage = lead.stage as Stage;
  const latestScreen = lead.screenings[0];
  const latestScore = lead.qualifications[0];
  const outreachApproved = await hasUsableApproval({
    gate: "outreach_campaign",
    subjectType: "lead",
    subjectId: lead.id,
  });
  const underwritingHref = `/underwriting/new?lead=${lead.leadId}`;

  return (
    <div className="space-y-6">
      <Notice ok={readParam(sp, "ok")} error={readParam(sp, "error")} />

      <PageHeader
        eyebrow={`${parcel.county} County${parcel.municipality ? ` · ${parcel.municipality}` : ""}`}
        title={<span className="font-mono text-[26px]">{parcel.parcelKey}</span>}
        description={parcel.address ?? "Address not recorded. Identity remains unverified until a named source confirms it."}
        actions={
          <>
            {parcel.recordClass === "sample" ? <Chip tone="border-ochre-300 bg-ochre-50 text-ochre-700">Sample record — contact blocked</Chip> : null}
            <StageChip stage={stage} />
            <EvidenceChip label={parcel.evidenceLabel} />
            <OpenThreadButton
              leadId={lead.id}
              redirectTo={`/parcels/${encodeURIComponent(parcel.parcelKey)}`}
              label="Message about this lead"
            />
            <Link href={underwritingHref} className={buttonClass}>
              Start underwriting
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-5">
          <Card eyebrow="Identity" title="Parcel facts">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              <KeyValue label="Track" value={TRACK_LABELS[track]} />
              <KeyValue label="Recorded acres" value={formatAcres(parcel.recordedAcres)} />
              <KeyValue label="GIS acres" value={formatAcres(parcel.gisAcres)} />
              <KeyValue label="Zoning indication" value={parcel.zoningIndication ?? "Unknown"} />
              <KeyValue label="Zoning source" value={parcel.zoningSource ?? "—"} />
              <KeyValue label="Access" value={parcel.accessStatus ?? "Unknown"} />
              <KeyValue label="Frontage" value={parcel.frontageStatus ?? "Unknown"} />
              <KeyValue label="Utility path" value={parcel.utilityPath ?? "Unknown"} />
              <KeyValue label="Source" value={`${lead.sourceName} · ${formatDate(lead.sourceDate)}`} />
            </dl>
            {parcel.notes ? <p className="mt-4 border-t border-line pt-3 text-[13px] leading-6 text-ink-soft">{parcel.notes}</p> : null}
          </Card>

          <Card eyebrow="Owner of record" title="Authority and contact permission">
            {parcel.owners.length === 0 ? (
              <EmptyState title="No owner recorded" description="Add the legal owner from a named source before scoring authority or contact permission." />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Legal name</Th>
                    <Th>Type</Th>
                    <Th>Authority</Th>
                    <Th>Permission</Th>
                  </tr>
                </thead>
                <tbody>
                  {parcel.owners.map((owner) => (
                    <tr key={owner.ownerId}>
                      <Td>
                        <div className="text-[13px] font-medium">{owner.legalName}</div>
                        <div className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{owner.ownerId}</div>
                      </Td>
                      <Td className="text-xs capitalize">{owner.ownerType}</Td>
                      <Td>
                        <Chip tone="border-line bg-parchment/60 text-ink-soft">
                          {AUTHORITY_LABELS[owner.authorityStatus as AuthorityStatus] ?? owner.authorityStatus}
                        </Chip>
                      </Td>
                      <Td>
                        <Chip tone="border-line bg-parchment/60 text-ink-soft">
                          {PERMISSION_LABELS[owner.contactPermissionStatus as PermissionStatus] ?? owner.contactPermissionStatus}
                        </Chip>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            <p className="mt-3 text-[11px] leading-4 text-ink-faint">
              Authority and permission are never inferred from a mailing list. Suppression is checked again at the outreach gate.
            </p>
          </Card>

          <Card eyebrow="Evidence" title="Field ledger">
            <EvidenceRows rows={parcel.evidence.slice(0, 12)} />
            <EvidenceForm parcelId={parcel.id} parcelKey={parcel.parcelKey} />
          </Card>

          <Card
            eyebrow="Independent screen"
            title="Fatal flaws and track fit"
            action={latestScreen ? <Chip tone="border-line bg-parchment/60 text-ink-soft">Last: {latestScreen.recommendation}</Chip> : null}
          >
            <ScreeningForm leadId={lead.leadId} parcelKey={parcel.parcelKey} track={track} latest={latestScreen} />
          </Card>

          <Card
            eyebrow="Scorecard"
            title="Qualification"
            action={
              latestScore ? (
                <Chip tone={latestScore.total >= 75 ? "border-forest-300 bg-forest-50 text-forest-800" : latestScore.total >= 55 ? "border-ochre-300 bg-ochre-50 text-ochre-700" : "border-line bg-parchment text-ink-soft"}>
                  {latestScore.total}/100 · {latestScore.band.replaceAll("_", " ")}
                </Chip>
              ) : null
            }
          >
            <QualificationForm leadId={lead.leadId} parcelKey={parcel.parcelKey} latest={latestScore} />
          </Card>

          <Card eyebrow="Gated" title="Outreach">
            <OutreachPanel
              leadId={lead.leadId}
              parcelKey={parcel.parcelKey}
              recordClass={parcel.recordClass}
              outreach={lead.outreach}
              approved={outreachApproved}
            />
          </Card>

          <Card
            eyebrow="Residual model"
            title="Underwritings"
            action={
              <Link href={underwritingHref} className="text-xs text-forest-700 underline decoration-forest-300">
                New packet
              </Link>
            }
          >
            {parcel.underwritings.length === 0 ? (
              <EmptyState title="No underwriting yet" description="A qualified lead can start a packet. Every input carries an evidence label and the model version is stored with the result." />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Packet</Th>
                    <Th>Recommendation</Th>
                    <Th>Residual</Th>
                    <Th>Presentation</Th>
                    <Th>Created</Th>
                  </tr>
                </thead>
                <tbody>
                  {parcel.underwritings.map((underwriting) => {
                    const residual = residualOf(underwriting.outputsJson);
                    return (
                      <tr key={underwriting.uwId}>
                        <Td>
                          <Link href={`/underwriting/${underwriting.uwId}`} className="font-mono text-xs text-forest-800 underline decoration-forest-200">
                            {underwriting.uwId}
                          </Link>
                        </Td>
                        <Td className="text-xs capitalize">{underwriting.recommendation}</Td>
                        <Td className="text-xs">{formatMoney(residual)}</Td>
                        <Td>
                          <Chip tone={underwriting.presentable ? "border-forest-300 bg-forest-50 text-forest-800" : "border-ochre-300 bg-ochre-50 text-ochre-700"}>
                            {underwriting.presentable ? "Presentable" : "Blocked"}
                          </Chip>
                        </Td>
                        <Td className="whitespace-nowrap text-xs text-ink-faint">{formatDate(underwriting.createdAt)}</Td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card eyebrow="Next action" title={lead.nextStep ?? "No next step recorded"}>
            <dl className="grid grid-cols-2 gap-4">
              <KeyValue label="Owner" value={lead.nextStepOwner ?? "—"} />
              <KeyValue label="Due" value={formatDate(lead.nextStepDate)} />
              <KeyValue label="Lead" value={lead.leadId} />
              <KeyValue label="Source date" value={formatDate(lead.sourceDate)} />
            </dl>
            <div className="mt-4 border-t border-line pt-4">
              <AdvanceStageForm leadId={lead.leadId} parcelKey={parcel.parcelKey} stage={stage} nextStages={allowedNextStages(stage)} />
            </div>
          </Card>

          <Card eyebrow="Accountability" title="Open tasks">
            {tasks.length === 0 ? (
              <p className="text-sm text-ink-faint">No tasks linked to this parcel.</p>
            ) : (
              <ul className="space-y-2.5">
                {tasks.slice(0, 8).map((task) => (
                  <li key={task.taskId} className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[13px] leading-5 text-ink">{task.title}</div>
                      <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-faint">
                        {task.taskId} · {task.owner} · due {formatDate(task.dueDate)}
                      </div>
                    </div>
                    <Chip tone={task.status === "open" ? "border-ochre-300 bg-ochre-50 text-ochre-700" : "border-line bg-parchment text-ink-soft"}>{task.status}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            eyebrow="Human gates"
            title="Approvals"
            action={
              <Link href="/approvals" className="text-xs text-forest-700 underline decoration-forest-300">
                Decide
              </Link>
            }
          >
            {approvals.length === 0 ? (
              <p className="text-sm text-ink-faint">No approvals requested for this parcel.</p>
            ) : (
              <ul className="space-y-2.5">
                {approvals.slice(0, 8).map((approval) => (
                  <li key={approval.approvalId} className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[13px] leading-5 text-ink">{approval.title}</div>
                      <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-faint">
                        {approval.approvalId} · {approval.gate.replaceAll("_", " ")}
                      </div>
                    </div>
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] ${APPROVAL_STATUS_TONE[approval.status as keyof typeof APPROVAL_STATUS_TONE] ?? ""}`}>
                      {approval.status.replaceAll("_", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card eyebrow="Offers" title="Recorded offers">
            {parcel.offers.length === 0 ? (
              <p className="text-sm text-ink-faint">No offers. An offer needs an approved price gate for this exact price and terms.</p>
            ) : (
              <ul className="space-y-2.5">
                {parcel.offers.map((offer) => (
                  <li key={offer.offerId} className="flex items-baseline justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs text-ink">{offer.offerId}</div>
                      <div className="text-[11px] text-ink-faint">{offer.result.replaceAll("_", " ")}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[13px] font-medium">{formatMoney(offer.price)}</div>
                      <div className="text-[11px] text-ink-faint">{offer.structure}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card eyebrow="Source register" title="Data pulls">
            {parcel.sourceRecords.length === 0 ? (
              <p className="text-sm text-ink-faint">No source pulls recorded against this parcel.</p>
            ) : (
              <ul className="space-y-2">
                {parcel.sourceRecords.slice(0, 6).map((record) => (
                  <li key={record.sourceId} className="text-[12px] leading-5">
                    <span className="font-mono text-ink">{record.sourceId}</span>{" "}
                    <span className="text-ink-soft">{record.datasetTitle}</span>
                    <div className="text-[11px] text-ink-faint">
                      {record.sourceName} · retrieved {formatDate(record.retrievalDate)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card eyebrow="Append-only" title="Activity">
            {activity.length === 0 ? (
              <p className="text-sm text-ink-faint">No activity recorded.</p>
            ) : (
              <ol className="space-y-3">
                {activity.slice(0, 10).map((row) => (
                  <li key={row.id} className="border-l border-line pl-3">
                    <div className="text-[12px] leading-5 text-ink">{row.summary}</div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">
                      {row.action} · {formatWhen(row.at)}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link href="/pipeline" className={secondaryButtonClass}>
          Back to pipeline
        </Link>
        <ApprovalStatusChip status={approvals[0]?.status ?? "draft"} />
        <span className="text-[11px] text-ink-faint">
          Created {formatDateTime(parcel.createdAt)} · updated {formatDateTime(parcel.updatedAt)}
        </span>
      </div>
    </div>
  );
}
import { OpenThreadButton } from "@/features/messages/components/OpenThreadButton";
