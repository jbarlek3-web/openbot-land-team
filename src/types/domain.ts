/**
 * Shared domain vocabulary. Every enumerated value here is stored as a String column
 * in SQLite (no native enums) and validated at the boundary by the matching Zod schema.
 */

export const TRACKS = ["luxury_residential", "residential_communities", "rural_residential"] as const;
export type Track = (typeof TRACKS)[number];

export const TRACK_LABELS: Record<Track, string> = {
  luxury_residential: "Luxury Residential",
  residential_communities: "Residential Communities",
  rural_residential: "Rural Residential",
};

export const TRACK_SHORT: Record<Track, string> = {
  luxury_residential: "Luxury",
  residential_communities: "Communities",
  rural_residential: "Rural",
};

export const STAGES = [
  "found",
  "screened",
  "hold",
  "pass",
  "outreach_approved",
  "contacted",
  "responded",
  "qualified",
  "underwriting",
  "presented",
  "offer_approved",
  "under_contract",
  "feasibility",
  "entitlement",
  "construction",
  "disposition",
  "closed",
  "lost",
] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  found: "Found",
  screened: "Screened",
  hold: "Hold",
  pass: "Pass",
  outreach_approved: "Outreach approved",
  contacted: "Contacted",
  responded: "Responded",
  qualified: "Qualified",
  underwriting: "Underwriting",
  presented: "Presented",
  offer_approved: "Offer approved",
  under_contract: "Under contract",
  feasibility: "Feasibility",
  entitlement: "Entitlement",
  construction: "Construction",
  disposition: "Disposition",
  closed: "Closed",
  lost: "Lost",
};

/** Ordered working pipeline. hold/pass/lost are terminal side states. */
export const STAGE_ORDER: Stage[] = [
  "found",
  "screened",
  "outreach_approved",
  "contacted",
  "responded",
  "qualified",
  "underwriting",
  "presented",
  "offer_approved",
  "under_contract",
  "feasibility",
  "entitlement",
  "construction",
  "disposition",
  "closed",
];

export const ACTIVE_STAGES: Stage[] = STAGE_ORDER.filter((s) => s !== "closed");

export const STAGE_TONE: Record<Stage, string> = {
  found: "bg-stone-100 text-stone-700 border-stone-300",
  screened: "bg-sky-50 text-sky-800 border-sky-200",
  hold: "bg-amber-50 text-amber-800 border-amber-300",
  pass: "bg-stone-100 text-stone-500 border-stone-300",
  outreach_approved: "bg-emerald-50 text-emerald-800 border-emerald-300",
  contacted: "bg-emerald-50 text-emerald-800 border-emerald-300",
  responded: "bg-emerald-50 text-emerald-800 border-emerald-300",
  qualified: "bg-lime-50 text-lime-900 border-lime-300",
  underwriting: "bg-indigo-50 text-indigo-800 border-indigo-300",
  presented: "bg-violet-50 text-violet-800 border-violet-300",
  offer_approved: "bg-teal-50 text-teal-800 border-teal-300",
  under_contract: "bg-cyan-50 text-cyan-900 border-cyan-300",
  feasibility: "bg-cyan-50 text-cyan-900 border-cyan-300",
  entitlement: "bg-blue-50 text-blue-900 border-blue-300",
  construction: "bg-orange-50 text-orange-900 border-orange-300",
  disposition: "bg-fuchsia-50 text-fuchsia-900 border-fuchsia-300",
  closed: "bg-forest-50 text-forest-800 border-forest-300",
  lost: "bg-rose-50 text-rose-700 border-rose-200",
};

export const EVIDENCE_LABELS = [
  "verified",
  "indicated",
  "inference",
  "working_assumption",
  "reverse_engineered_estimate",
  "unverified",
  "stale",
  "conflicting",
  "missing",
] as const;
export type EvidenceLabel = (typeof EVIDENCE_LABELS)[number];

export const EVIDENCE_LABEL_TEXT: Record<EvidenceLabel, string> = {
  verified: "Verified",
  indicated: "Indicated",
  inference: "Inference",
  working_assumption: "Working assumption",
  reverse_engineered_estimate: "Reverse-engineered estimate",
  unverified: "Unverified",
  stale: "Stale",
  conflicting: "Conflicting",
  missing: "Missing",
};

export const EVIDENCE_STYLES: Record<EvidenceLabel, string> = {
  verified: "bg-[#2f6b4f]/10 text-[#2f6b4f] border-[#2f6b4f]/30",
  indicated: "bg-[#5b7a4a]/10 text-[#4d6a3e] border-[#5b7a4a]/30",
  inference: "bg-[#8a6d3b]/10 text-[#7a5f31] border-[#8a6d3b]/30",
  working_assumption: "bg-[#a8742f]/10 text-[#8f6126] border-[#a8742f]/30",
  reverse_engineered_estimate: "bg-[#a05a2c]/10 text-[#8a4c22] border-[#a05a2c]/30",
  unverified: "bg-[#8b5a5a]/10 text-[#7d4d4d] border-[#8b5a5a]/30",
  stale: "bg-[#6e6e6e]/10 text-[#5f5f5f] border-[#6e6e6e]/30",
  conflicting: "bg-[#b03a2e]/10 text-[#a03024] border-[#b03a2e]/30",
  missing: "bg-[#9a9a9a]/10 text-[#7d7d7d] border-[#9a9a9a]/40 border-dashed",
};

export const GATES = [
  "market_approval",
  "outreach_campaign",
  "price_or_terms",
  "signing",
  "spending",
  "publishing",
  "uploading",
  "external_representation",
  "model_change",
  "export_personal_data",
] as const;
export type Gate = (typeof GATES)[number];

export const GATE_LABELS: Record<Gate, string> = {
  market_approval: "Market approval",
  outreach_campaign: "Outreach campaign",
  price_or_terms: "Price or terms",
  signing: "Signing",
  spending: "Spending",
  publishing: "Publishing",
  uploading: "Uploading",
  external_representation: "External representation",
  model_change: "Model change",
  export_personal_data: "Export personal data",
};

export const GATE_DESCRIPTIONS: Record<Gate, string> = {
  market_approval: "Approve a county, municipality, track and source set before research is queued.",
  outreach_campaign: "Approve the exact list, channel, copy or script, sender identity, frequency and suppression process.",
  price_or_terms: "Approve the exact price, terms, contingencies, expiration and speaker before anything is quoted.",
  signing: "Approve signature on an LOI, option, contract or amendment on a counsel-approved form.",
  spending: "Approve a vendor, scope, budget, reliance and deadline before any order or payment.",
  publishing: "Approve publication of any external material.",
  uploading: "Approve an upload of company or deal information to an external service.",
  external_representation: "Approve how Shadow Solutions is represented to a third party; never as another company.",
  model_change: "Approve a written change to buy criteria or the underwriting model, with a version note.",
  export_personal_data: "Approve export of personal contact data with a named purpose.",
};

export const APPROVAL_STATUSES = [
  "draft",
  "pending",
  "approved",
  "approved_with_conditions",
  "rejected",
  "expired",
  "superseded",
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const APPROVAL_STATUS_TONE: Record<ApprovalStatus, string> = {
  draft: "bg-stone-100 text-stone-600 border-stone-300",
  pending: "bg-amber-50 text-amber-800 border-amber-300",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-300",
  approved_with_conditions: "bg-teal-50 text-teal-800 border-teal-300",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  expired: "bg-stone-100 text-stone-500 border-stone-300",
  superseded: "bg-stone-100 text-stone-500 border-stone-300",
};

export const DIVISIONS = [
  "acquisition_feasibility",
  "entitlements",
  "design_engineering",
  "construction_delivery",
  "portfolio_operations",
] as const;
export type Division = (typeof DIVISIONS)[number];

export const DIVISION_LABELS: Record<Division, string> = {
  acquisition_feasibility: "Acquisition and Feasibility",
  entitlements: "Entitlements and Approvals",
  design_engineering: "Design and Engineering Coordination",
  construction_delivery: "Construction Delivery",
  portfolio_operations: "Portfolio and Operations",
};

export const PERMISSION_STATUSES = [
  "unknown",
  "approved_campaign_only",
  "opted_in",
  "replied",
  "do_not_contact",
  "wrong_person",
  "authority_reroute",
  "deceased_estate_review",
  "broker_represented",
] as const;
export type PermissionStatus = (typeof PERMISSION_STATUSES)[number];

export const PERMISSION_LABELS: Record<PermissionStatus, string> = {
  unknown: "Unknown",
  approved_campaign_only: "Approved campaign only",
  opted_in: "Opted in",
  replied: "Replied",
  do_not_contact: "Do not contact",
  wrong_person: "Wrong person",
  authority_reroute: "Authority reroute",
  deceased_estate_review: "Deceased / estate review",
  broker_represented: "Broker represented",
};

export const AUTHORITY_STATUSES = [
  "unverified",
  "verified_owner",
  "verified_authorized",
  "estate_review",
  "entity_review",
  "unknown",
] as const;
export type AuthorityStatus = (typeof AUTHORITY_STATUSES)[number];

export const AUTHORITY_LABELS: Record<AuthorityStatus, string> = {
  unverified: "Unverified",
  verified_owner: "Verified owner",
  verified_authorized: "Verified authorized signer",
  estate_review: "Estate review",
  entity_review: "Entity review",
  unknown: "Unknown",
};

export const TASK_STATUSES = ["open", "in_progress", "blocked", "done", "cancelled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const CHANNELS = ["letter", "phone", "email", "in_person", "text", "broker"] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  letter: "Letter",
  phone: "Phone",
  email: "Email",
  in_person: "In person",
  text: "Text",
  broker: "Broker",
};

export const RECORD_CLASSES = ["live", "sample"] as const;
export type RecordClass = (typeof RECORD_CLASSES)[number];

export function isStage(value: string): value is Stage {
  return (STAGES as readonly string[]).includes(value);
}

export function isTrack(value: string): value is Track {
  return (TRACKS as readonly string[]).includes(value);
}

export function isEvidenceLabel(value: string): value is EvidenceLabel {
  return (EVIDENCE_LABELS as readonly string[]).includes(value);
}

export function isGate(value: string): value is Gate {
  return (GATES as readonly string[]).includes(value);
}
