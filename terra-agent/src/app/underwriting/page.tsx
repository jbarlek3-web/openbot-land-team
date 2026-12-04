import Link from "next/link";
import { listUnderwritings } from "@/features/underwriting/underwriting.service";
import { MODEL_NAME, MODEL_VERSION } from "@/features/underwriting/underwriting";
import { TRACK_LABELS, type Track } from "@/types/domain";
import { formatDate, formatMoney } from "@/lib/utils";
import { readParam, type SearchParams } from "@/lib/action-result";
import { Card, Chip, EmptyState, Notice, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { buttonClass } from "@/components/ui/form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Underwriting" };

function residualOf(json: string): number | null {
  try {
    const parsed = JSON.parse(json) as { maxRawLandOffer?: number };
    return typeof parsed.maxRawLandOffer === "number" ? parsed.maxRawLandOffer : null;
  } catch {
    return null;
  }
}

export default async function UnderwritingPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const records = await listUnderwritings();

  return (
    <div>
      <Notice ok={readParam(params, "ok")} error={readParam(params, "error")} />
      <PageHeader
        eyebrow="Residual model"
        title="Underwriting"
        description={`${MODEL_NAME} v${MODEL_VERSION}. Every packet stores its inputs, outputs, evidence labels and guardrails. A packet with blocking items cannot be presented until they close or J. Barlek acknowledges them.`}
        actions={
          <Link href="/underwriting/new" className={buttonClass}>
            New packet
          </Link>
        }
      />

      {records.length === 0 ? (
        <EmptyState
          title="No underwriting packets yet"
          description="Qualify a lead, then build the first packet. The model refuses zero lots, negative residuals and unverified inputs as presentation blockers."
          action={
            <Link href="/underwriting/new" className={buttonClass}>
              New packet
            </Link>
          }
        />
      ) : (
        <Card bodyClassName="px-0 py-0">
          <Table>
            <thead>
              <tr>
                <Th>Packet</Th>
                <Th>Parcel</Th>
                <Th>Track</Th>
                <Th>Recommendation</Th>
                <Th>Residual</Th>
                <Th>Presentation</Th>
                <Th>Approval</Th>
                <Th>Created</Th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.uwId} className="hover:bg-panel/50">
                  <Td>
                    <Link href={`/underwriting/${record.uwId}`} className="font-mono text-xs font-medium text-forest-800 underline decoration-forest-200">
                      {record.uwId}
                    </Link>
                  </Td>
                  <Td>
                    <Link href={`/parcels/${record.parcel.parcelKey}`} className="font-mono text-xs text-ink-soft underline decoration-line">
                      {record.parcel.parcelKey}
                    </Link>
                    <div className="text-[11px] text-ink-faint">
                      {record.parcel.municipality ?? "—"} · {record.parcel.county}
                    </div>
                  </Td>
                  <Td className="text-xs">{TRACK_LABELS[record.track as Track]}</Td>
                  <Td className="text-xs capitalize">{record.recommendation}</Td>
                  <Td className="text-xs">{formatMoney(residualOf(record.outputsJson))}</Td>
                  <Td>
                    <Chip tone={record.presentable ? "border-forest-300 bg-forest-50 text-forest-800" : "border-ochre-300 bg-ochre-50 text-ochre-700"}>
                      {record.presentable ? "Presentable" : "Blocked"}
                    </Chip>
                  </Td>
                  <Td className="font-mono text-xs text-ink-faint">{record.approvalId ?? "—"}</Td>
                  <Td className="whitespace-nowrap text-xs text-ink-faint">{formatDate(record.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}
