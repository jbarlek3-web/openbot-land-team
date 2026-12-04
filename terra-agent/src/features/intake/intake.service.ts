import { db } from "@/server/db";
import { logActivity } from "@/server/audit";
import { DomainError } from "@/server/errors";
import { normalizeCounty } from "@/features/parcels/parcel-key";
import { isStage } from "@/types/domain";
import { getTemplate, parseCsv, validateHeaders } from "./templates";

export interface StageImportResult {
  batchId: string;
  template: string;
  rowCount: number;
  headers: string[];
}

export async function stageCsvImport(input: {
  templateKey: string;
  fileName: string;
  text: string;
  actor?: string;
}): Promise<StageImportResult> {
  const template = getTemplate(input.templateKey);
  if (!template) throw new DomainError(`Unknown CSV template: ${input.templateKey}`);

  const { headers, rows } = parseCsv(input.text);
  const check = validateHeaders(template, headers);
  if (!check.ok) {
    const parts = [
      check.missing.length ? `missing columns: ${check.missing.join(", ")}` : "",
      check.unexpected.length ? `unexpected columns: ${check.unexpected.join(", ")}` : "",
    ].filter(Boolean);
    throw new DomainError(`The file does not match ${template.fileName}. ${parts.join("; ")}`);
  }
  if (rows.length === 0) throw new DomainError("The file has a valid header but no data rows.");

  const batch = await db.importBatch.create({
    data: {
      template: template.key,
      fileName: input.fileName,
      rowCount: rows.length,
      status: "staged",
      rows: {
        create: rows.map((row, index) => ({
          rowNumber: index + 2,
          dataJson: JSON.stringify(row),
        })),
      },
    },
  });

  await logActivity({
    actor: input.actor ?? "J. Barlek",
    action: "import.staged",
    entityType: "import",
    entityId: batch.id,
    summary: `${input.fileName}: ${rows.length} rows staged against ${template.fileName}.`,
    detail: { template: template.key, headers },
  });

  return { batchId: batch.id, template: template.key, rowCount: rows.length, headers };
}

function num(value: string | undefined): number | undefined {
  if (!value || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function date(value: string | undefined): Date | undefined {
  if (!value || value.trim() === "") return undefined;
  const parsed = new Date(`${value.trim()}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

const EVIDENCE_FROM_CSV: Record<string, string> = {
  verified: "verified",
  indicated: "indicated",
  unverified: "unverified",
  stale: "stale",
  conflicting: "conflicting",
  missing: "missing",
};

export interface PromotionSummary {
  created: number;
  skipped: number;
  errors: { row: number; message: string }[];
  stagedOnly: boolean;
  note: string;
}

export async function promoteBatch(batchId: string, actor = "J. Barlek"): Promise<PromotionSummary> {
  const batch = await db.importBatch.findUnique({ where: { id: batchId }, include: { rows: { orderBy: { rowNumber: "asc" } } } });
  if (!batch) throw new DomainError("Import batch not found.");
  const template = getTemplate(batch.template);
  if (!template) throw new DomainError(`Unknown template on batch: ${batch.template}`);

  if (template.promotion === "staged_only") {
    await db.importBatch.update({ where: { id: batch.id }, data: { status: "staged" } });
    return {
      created: 0,
      skipped: batch.rows.length,
      errors: [],
      stagedOnly: true,
      note: template.promotionNote,
    };
  }

  const markets = await db.market.findMany();
  const marketFor = (county: string) =>
    markets.find((market) => normalizeCounty(market.county) === normalizeCounty(county))?.id;

  const summary: PromotionSummary = { created: 0, skipped: 0, errors: [], stagedOnly: false, note: template.promotionNote };

  for (const row of batch.rows) {
    const data = JSON.parse(row.dataJson) as Record<string, string>;
    try {
      if (template.key === "parcels") {
        const parcelKey = data.parcel_key?.trim();
        const state = data.state?.trim().toUpperCase().slice(0, 2);
        const county = data.county?.trim().replace(/\s+County$/i, "");
        const parcelId = data.parcel_id?.trim();
        if (!parcelKey || !state || !county || !parcelId) {
          throw new Error("parcel_key, state, county and parcel_id are required.");
        }
        const exists = await db.parcel.findUnique({ where: { parcelKey }, select: { id: true } });
        if (exists) {
          summary.skipped += 1;
          continue;
        }
        await db.parcel.create({
          data: {
            parcelKey,
            state,
            county,
            parcelId,
            municipality: data.municipality || undefined,
            address: data.address || undefined,
            marketId: marketFor(county),
            zoningIndication: data.zoning_indication || undefined,
            zoningSource: data.zoning_source || undefined,
            zoningDate: date(data.zoning_date),
            recordedAcres: num(data.recorded_acres),
            gisAcres: num(data.gis_acres),
            surveyedAcres: num(data.surveyed_acres),
            constrainedAcres: num(data.constrained_acres),
            netDevelopableLow: num(data.net_developable_acres_low),
            netDevelopableHigh: num(data.net_developable_acres_high),
            accessStatus: data.access_status || undefined,
            frontageStatus: data.frontage_status || undefined,
            utilityPath: data.utility_path || undefined,
            environmentalFlags: data.environmental_flags || undefined,
            geotechnicalFlags: data.geotechnical_flags || undefined,
            preliminaryYieldLow: num(data.preliminary_yield_low),
            preliminaryYieldHigh: num(data.preliminary_yield_high),
            evidenceLabel: EVIDENCE_FROM_CSV[data.evidence_confidence ?? ""] ?? "unverified",
            sourceRegisterId: data.source_register_id || undefined,
          },
        });
        summary.created += 1;
      } else if (template.key === "leads") {
        const leadId = data.lead_id?.trim();
        const parcelKey = data.parcel_key?.trim();
        const track = data.track?.trim();
        if (!leadId || !parcelKey || !track) throw new Error("lead_id, parcel_key and track are required.");
        const parcel = await db.parcel.findUnique({ where: { parcelKey }, select: { id: true, marketId: true, recordClass: true } });
        if (!parcel) throw new Error(`Parcel ${parcelKey} does not exist. Import parcels first.`);
        const exists = await db.lead.findUnique({ where: { leadId }, select: { id: true } });
        if (exists) {
          summary.skipped += 1;
          continue;
        }
        const stage = data.stage?.trim();
        await db.lead.create({
          data: {
            leadId,
            parcelId: parcel.id,
            marketId: parcel.marketId,
            track,
            sourceName: data.source_name || "CSV import",
            sourceDate: date(data.source_date) ?? new Date(),
            campaignId: data.campaign_id || undefined,
            stage: stage && isStage(stage) ? stage : "found",
            screenResult: data.screen_result || undefined,
            qualificationScore: num(data.qualification_score),
            contactPermissionStatus: data.contact_permission_status || "unknown",
            nextStep: data.next_step || undefined,
            nextStepOwner: data.next_step_owner || undefined,
            nextStepDate: date(data.next_step_date),
            evidenceLabel: EVIDENCE_FROM_CSV[data.evidence_confidence ?? ""] ?? "unverified",
            recordClass: parcel.recordClass,
            notes: data.notes || undefined,
          },
        });
        summary.created += 1;
      } else if (template.key === "owners") {
        const ownerId = data.owner_id?.trim();
        const parcelKey = data.parcel_key?.trim();
        const legalName = data.legal_owner_name?.trim();
        if (!ownerId || !parcelKey || !legalName) throw new Error("owner_id, parcel_key and legal_owner_name are required.");
        const parcel = await db.parcel.findUnique({ where: { parcelKey }, select: { id: true } });
        if (!parcel) throw new Error(`Parcel ${parcelKey} does not exist. Import parcels first.`);
        const exists = await db.owner.findUnique({ where: { ownerId }, select: { id: true } });
        if (exists) {
          summary.skipped += 1;
          continue;
        }
        await db.owner.create({
          data: {
            ownerId,
            legalName,
            ownerType: data.owner_type || "unknown",
            parcelId: parcel.id,
            mailingAddress: data.mailing_address || undefined,
            authorityStatus: data.authority_status || "unverified",
            authorityEvidence: data.authority_evidence || undefined,
            entityOrEstateIndicator: data.entity_or_estate_indicator || undefined,
            taxIndicator: data.tax_indicator || undefined,
            lienIndicator: data.lien_indicator || undefined,
            contactRoute: data.contact_route || undefined,
            contactPermissionStatus: data.contact_permission_status || "unknown",
            suppressionStatus: data.suppression_status || "none",
            verificationDate: date(data.verification_date),
            sourceName: data.source_name || undefined,
            notes: data.notes || undefined,
          },
        });
        summary.created += 1;
      } else if (template.key === "suppression") {
        const suppressionId = data.suppression_id?.trim();
        if (!suppressionId) throw new Error("suppression_id is required.");
        const exists = await db.suppression.findUnique({ where: { suppressionId }, select: { id: true } });
        if (exists) {
          summary.skipped += 1;
          continue;
        }
        await db.suppression.create({
          data: {
            suppressionId,
            personName: data.person_name || undefined,
            companyName: data.company_name || undefined,
            parcelKey: data.parcel_key || undefined,
            address: data.mailing_address || undefined,
            phone: data.phone || undefined,
            email: data.email || undefined,
            channelScope: data.channel_scope || "all",
            reason: data.reason || "Imported suppression",
            source: data.source || "CSV import",
            suppressedAt: date(data.suppressed_at) ?? new Date(),
            reviewer: data.reviewer || actor,
            notes: data.notes || undefined,
          },
        });
        if (data.parcel_key) {
          const parcel = await db.parcel.findUnique({ where: { parcelKey: data.parcel_key }, select: { id: true } });
          if (parcel) {
            await db.owner.updateMany({
              where: { parcelId: parcel.id },
              data: { suppressionStatus: "suppressed", contactPermissionStatus: "do_not_contact" },
            });
          }
        }
        summary.created += 1;
      }
    } catch (error) {
      summary.errors.push({
        row: row.rowNumber,
        message: error instanceof Error ? error.message : "Unknown row error.",
      });
    }
  }

  await db.importBatch.update({
    where: { id: batch.id },
    data: {
      status: summary.errors.length > 0 && summary.created === 0 ? "rejected" : "promoted",
      errorsJson: summary.errors.length ? JSON.stringify(summary.errors) : null,
    },
  });

  await logActivity({
    actor,
    action: "import.promoted",
    entityType: "import",
    entityId: batch.id,
    summary: `${batch.fileName}: ${summary.created} created, ${summary.skipped} skipped, ${summary.errors.length} errors.`,
    detail: summary,
  });

  return summary;
}

export async function listBatches() {
  return db.importBatch.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
}
