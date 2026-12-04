import { parse } from "csv-parse/sync";

export interface CsvTemplate {
  key: string;
  fileName: string;
  label: string;
  headers: readonly string[];
  promotion: "enabled" | "staged_only";
  promotionNote: string;
}

export const CSV_TEMPLATES: readonly CsvTemplate[] = [
  {
    key: "parcels",
    fileName: "parcels.csv",
    label: "Parcels",
    promotion: "enabled",
    promotionNote: "Creates one parcel per state + county + parcel ID. Existing keys are skipped as duplicates.",
    headers: [
      "parcel_key", "state", "county", "parcel_id", "municipality", "address", "zoning_indication", "zoning_source",
      "zoning_date", "recorded_acres", "gis_acres", "surveyed_acres", "constrained_acres", "net_developable_acres_low",
      "net_developable_acres_high", "access_status", "frontage_status", "utility_path", "environmental_flags",
      "geotechnical_flags", "preliminary_yield_low", "preliminary_yield_high", "evidence_confidence", "source_register_id",
    ],
  },
  {
    key: "leads",
    fileName: "leads.csv",
    label: "Leads",
    promotion: "enabled",
    promotionNote: "Creates a lead against an existing parcel key. Unknown parcel keys are rejected row by row.",
    headers: [
      "lead_id", "parcel_key", "state", "county", "municipality", "track", "source_name", "source_date", "campaign_id",
      "stage", "screen_result", "qualification_score", "owner_id", "broker_id", "contact_permission_status", "next_step",
      "next_step_owner", "next_step_date", "evidence_confidence", "notes",
    ],
  },
  {
    key: "owners",
    fileName: "owners.csv",
    label: "Owners",
    promotion: "enabled",
    promotionNote: "Creates owners against an existing parcel key. Authority status stays separate from contact status.",
    headers: [
      "owner_id", "legal_owner_name", "owner_type", "parcel_key", "mailing_address", "authority_status", "authority_evidence",
      "entity_or_estate_indicator", "tax_indicator", "lien_indicator", "contact_route", "contact_permission_status",
      "suppression_status", "verification_date", "source_name", "notes",
    ],
  },
  {
    key: "brokers",
    fileName: "brokers.csv",
    label: "Brokers",
    promotion: "staged_only",
    promotionNote: "Staged with header validation only in v1. Create broker records from the parcel record.",
    headers: [
      "broker_id", "broker_name", "firm_name", "license_status", "markets", "tracks", "submission_route",
      "contact_permission_status", "verification_date", "source_name", "last_submission_date", "last_response_date", "notes",
    ],
  },
  {
    key: "outreach",
    fileName: "outreach.csv",
    label: "Outreach",
    promotion: "staged_only",
    promotionNote: "Staged only. Outreach must be created through the approval gate, never imported as sent history.",
    headers: [
      "outreach_id", "campaign_id", "lead_id", "opportunity_id", "parcel_key", "contact_id", "owner_id", "broker_id",
      "channel", "copy_or_script_version", "sender_identity", "approval_id", "suppression_checked_at", "sent_at",
      "delivery_status", "response_status", "opt_out_status", "next_step", "next_step_owner", "next_step_date", "notes",
    ],
  },
  {
    key: "underwriting",
    fileName: "underwriting.csv",
    label: "Underwriting",
    promotion: "staged_only",
    promotionNote: "Staged only. Underwriting is created by the model so the arithmetic and guardrails stay reproducible.",
    headers: [
      "underwriting_id", "opportunity_id", "parcel_key", "track", "model_name", "model_version", "yield_low", "yield_high",
      "revenue_basis", "revenue_amount", "horizontal_cost", "soft_cost", "carry_cost", "disposition_cost", "contingency",
      "required_profit", "maximum_raw_land_value", "recommended_price", "recommended_terms", "downside_case", "assumptions",
      "unknowns", "recommendation", "approval_id", "reviewer", "review_date",
    ],
  },
  {
    key: "offers",
    fileName: "offers.csv",
    label: "Offers",
    promotion: "staged_only",
    promotionNote: "Staged only. Offers require an approved price-or-terms gate.",
    headers: [
      "offer_id", "opportunity_id", "underwriting_id", "buyer_legal_name", "seller_legal_name", "parcel_key", "price",
      "deposit", "structure", "contingencies", "expiration_date", "closing_date", "broker_compensation", "form_name",
      "counsel_review_status", "approval_id", "communicated_at", "communicated_by", "result", "notes",
    ],
  },
  {
    key: "contracts",
    fileName: "contracts.csv",
    label: "Contracts",
    promotion: "staged_only",
    promotionNote: "Staged only. Contracts require an approved signing gate.",
    headers: [
      "contract_id", "offer_id", "opportunity_id", "contract_type", "buyer_legal_name", "seller_legal_name", "parcel_key",
      "signed_date", "deposit_amount", "deposit_receipt_status", "due_diligence_deadline", "entitlement_deadline",
      "extension_terms", "termination_terms", "title_status", "survey_status", "feasibility_status", "closing_date", "status",
      "document_id", "notes",
    ],
  },
  {
    key: "closings",
    fileName: "closings.csv",
    label: "Closings",
    promotion: "staged_only",
    promotionNote: "Staged only.",
    headers: [
      "closing_id", "contract_id", "parcel_key", "closing_date", "settlement_provider", "title_policy_status", "funds_status",
      "prorations_status", "transfer_tax_status", "recording_status", "post_closing_obligations", "closed_file_status",
      "lessons_learned", "notes",
    ],
  },
  {
    key: "buyers",
    fileName: "buyers.csv",
    label: "Buyers",
    promotion: "staged_only",
    promotionNote: "Staged only. Buyer demand must carry a verification source and date; a name on a list is not demand.",
    headers: [
      "buyer_id", "buyer_name", "buyer_type", "tracks", "geographies", "product_types", "criteria", "price_basis",
      "takedown_capacity", "decision_route", "verification_source", "verification_date", "confidentiality_status", "status",
      "next_step", "next_step_owner", "next_step_date", "notes",
    ],
  },
  {
    key: "suppression",
    fileName: "suppression.csv",
    label: "Suppression",
    promotion: "enabled",
    promotionNote: "Creates suppression records and immediately marks matching owners do-not-contact.",
    headers: [
      "suppression_id", "person_name", "company_name", "parcel_key", "mailing_address", "phone", "email", "channel_scope",
      "reason", "source", "suppressed_at", "reviewer", "notes",
    ],
  },
  {
    key: "tasks",
    fileName: "tasks-approvals.csv",
    label: "Tasks and approvals",
    promotion: "staged_only",
    promotionNote: "Staged only. Approvals can only be created by the gate workflow.",
    headers: [
      "record_id", "record_type", "linked_entity_type", "linked_entity_id", "action_or_decision", "owner", "due_date",
      "status", "approval_scope", "approver", "approval_date", "evidence_document_id", "notes",
    ],
  },
] as const;

export function getTemplate(key: string): CsvTemplate | undefined {
  return CSV_TEMPLATES.find((template) => template.key === key);
}

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

export function parseCsv(text: string): ParsedCsv {
  const headerRows = parse(text, { to_line: 1, bom: true, trim: true }) as string[][];
  const headers = (headerRows[0] ?? []).map((header) => header.trim());
  const rows = parse(text, {
    columns: true,
    bom: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: false,
  }) as Record<string, string>[];
  return { headers, rows };
}

export interface HeaderCheck {
  ok: boolean;
  missing: string[];
  unexpected: string[];
}

export function validateHeaders(template: CsvTemplate, headers: string[]): HeaderCheck {
  const expected = new Set(template.headers);
  const actual = new Set(headers);
  const missing = template.headers.filter((header) => !actual.has(header));
  const unexpected = headers.filter((header) => !expected.has(header));
  return { ok: missing.length === 0 && unexpected.length === 0, missing, unexpected };
}
