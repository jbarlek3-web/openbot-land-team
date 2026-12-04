# Shadow Solutions OS — Architecture

Status: v1 build plan, 2026-12-04. Owner: J. Barlek. Built from the Shadow Solutions
land-sourcing package (brief/) and the OpenBot v1.2.11 clone (openbot-src/).

## 1. Decision

OpenBot is an AI-coworker workspace whose backend is distributed as Docker images and
requires CopilotKit Intelligence plus Bun. This machine has no Docker, no Bun, and no WSL
access, so the OpenBot server cannot run here. OpenBot is therefore kept as the platform
base and integration target, not the runtime:

- `openbot-src/` — the cloned MIT-licensed template, used for its bot catalog and skill
  formats.
- `openbot-pack/` — generated, drop-in OpenBot artifacts: 22 bot YAML definitions in the
  OpenBot catalog schema (`id`, `name`, `role_description`, `system_prompt`, `skills`) plus
  the shared-controls and Pennsylvania open-data skills. When a Docker + Intelligence
  host exists, this pack loads the same 22 agents into OpenBot unchanged.
- `shadow-solutions-os/` — the operational system that runs here: the parcel-level
  pipeline, screening, underwriting, evidence ledger, approval gates, agent queues, source
  register, intake, and audit. This is the part OpenBot does not provide.

One source of truth: agent identity, playbooks, skills and queue routing live in
`src/features/agents/agent.catalog.ts` + `content/agents/*.md`; the OpenBot pack is
generated from them by `scripts/export-openbot-pack.ts`, never hand-maintained twice.

## 2. Stack

| Concern | Choice | Reason |
|---|---|---|
| Runtime | Node 24 (installed) | Present on the machine; no Docker/Bun required |
| Framework | Next.js 16 App Router, React 19 | Server components, server actions, one deployable unit |
| Language | TypeScript, `strict` | Project standard |
| Persistence | Prisma 6 + SQLite | Zero-install local system of record; provider swappable to Postgres for a team deployment |
| Validation | Zod 4 at every boundary | CSV, forms, server actions, JSON columns |
| Styling | Tailwind CSS 4 + design tokens | Dense operational UI without a component-library lock-in |
| Tests | Vitest 5 | Unit + integration against a temporary SQLite database |

SQLite constraints accepted deliberately: no native enums and no scalar lists. Enumerated
values are `String` columns backed by Zod schemas and TypeScript unions; lists are JSON text
with parse helpers. This keeps the schema portable to Postgres later without a rewrite.

## 3. Layers and boundaries

```
src/app/**            Routes, layouts, server actions wiring only.
src/components/**     Shared UI primitives (shell, chips, tables, forms).
src/features/<mod>/** One module per domain area:
                        <mod>.types.ts      domain types and unions
                        <mod>.schema.ts     Zod contracts
                        <mod>.service.ts    business rules and persistence
                        <mod>.actions.ts    "use server" entry points
                        components/**       feature UI
                        <mod>.test.ts       unit tests
src/server/db.ts      Prisma singleton
src/server/audit.ts   Append-only activity log
src/lib/**            Formatting, ids, class helpers
prisma/schema.prisma  Data model
content/**            Agent playbooks and skill files (source material, read-only)
scripts/**            Seed, sample workflow, OpenBot pack export
```

Rules: routes never talk to Prisma directly; they call a feature service or action. Pure
domain logic (underwriting math, scoring, gates, dedupe) takes plain inputs and returns
plain outputs, so it is testable without a database.

## 4. Data model (one record per parcel or assemblage)

Core: `Market`, `Municipality`, `TrackProfile`, `Parcel`, `Owner`, `Contact`, `Broker`,
`Lead`, `Opportunity`, `Screening`, `Qualification`, `Underwriting`, `Approval`, `Outreach`,
`Offer`, `Contract`, `Closing`, `Buyer`, `Task`, `Document`, `Suppression`, `SourceRecord`,
`Evidence`, `Activity`, `Agent`, `ImportBatch`, `StagedRow`.

Non-negotiables encoded in the schema:

- Parcel identity is `parcelKey = STATE-COUNTY-PARCELID` (unique), built from separate
  state / county / parcelId columns.
- Acreage ladder is five separate fields: recorded, GIS, surveyed, constrained, net
  developable low/high. They are never collapsed.
- Owner of record and authority to convey are separate (`Owner.authorityStatus`,
  `Owner.authorityEvidence`).
- Price as stated (Lead/Owner notes), recommended price (Underwriting), and approved price
  (Approval scope) are separate records.
- Yield is four separate fields: preliminary, entitled, recorded lots, delivered lots
  (`Parcel.preliminaryYield*`, `Opportunity`/project fields).
- Estimate, bid, contract amount, change order and actual cost are separate cost records;
  the underwriting model only consumes labelled cost lines.
- Every material field can carry an `Evidence` row: entity, field, label, source, source
  date, reviewer, note.

## 5. Evidence model

`EvidenceLabel`: `verified | indicated | inference | working_assumption |
reverse_engineered_estimate | unverified | stale | conflicting | missing`.

- `verified` requires a named source, a source date and a reviewer.
- The underwriting service refuses to mark a packet `presentable` while any *critical*
  input is not `verified` or `indicated`; it returns the blocking list instead.
- Conflicting sources stay conflicting: the service never averages them.
- Sample records carry `recordClass = sample` and are visibly badged; they are excluded
  from outreach queues.

## 6. Approval gates

`GateType`: `market_approval | outreach_campaign | price_or_terms | signing | spending |
publishing | uploading | external_representation | model_change | export_personal_data`.

Every external or committing action calls `assertGate({ gate, subjectType, subjectId,
payload, actor })`:

1. Canonicalize the payload, hash it (SHA-256), and look for an `Approval` with the same
   gate, subject and hash whose status is `approved` or `approved_with_conditions` and
   whose `expiresAt` is in the future.
2. No match → write a `refused` Activity row and throw `GateError`. The UI shows the exact
   missing approval.
3. Match → write a `permitted` Activity row and proceed.

Approvals are recorded by the human approver (default `J. Barlek`) with scope, conditions
and an expiry. Changing any payload byte changes the hash and voids the approval.

## 7. Underwriting model (doc 12, labelled as working assumptions)

Residual land value per product line:

```
finishedLotValue = Σ lotCount × avgSellingPrice × finishedLotRatio
sellingCosts     = finishedLotValue × (commission% + transferTax% + closing%) + auction
contingency      = (hard + soft) × contingency%
targetProfit     = finishedLotValue × targetProfit%
maxRawLandOffer  = finishedLotValue − hard − soft − selling − contingency − targetProfit
```

Track presets (from doc 12, `reverse_engineered_estimate` / `working_assumption`):

- Luxury: finished-lot ratio anchor 16.0–22.1% of home value.
- Production: 20–22% finished lots; 8–12% paper lots.
- Rural: low-capex benchmark ~$4,500/lot hard cost (unverified Pine Grove benchmark).

Guardrails return named failures: negative residual, ratio above anchor without verified
builder evidence, unverified critical inputs, production ratio above 22%, paper-lot value
above 12%, rural hard cost materially above benchmark. A packet with any blocking guardrail
cannot request `price_or_terms` approval.

## 8. Qualification scorecard (100 points, doc 3 §6)

Track/market 15, physical 20, utility 15, entitlement 15, owner/broker route 10, exit
evidence 15, economics readiness 10. Each criterion is `met | missing | conflict`; only
`met` scores, `missing` scores zero and is listed by name. A fatal flaw overrides the
score. Bands: 75–100 present for underwriting; 55–74 hold for named evidence; <55 pass.

## 9. Modules and routes

| Route | Module | Purpose |
|---|---|---|
| `/` | command | Today's picture: gates waiting, stage counts, evidence gaps, deadlines |
| `/pipeline` | pipeline | Parcel-level pipeline, filters by county/track/stage |
| `/pipeline/new` | intake | Manual parcel + lead intake with source and evidence |
| `/parcels/[parcelKey]` | parcels | Record: identity, acreage ladder, constraints, owners, screening, score, underwriting, approvals, tasks, documents, evidence, audit |
| `/underwriting` | underwriting | Model list, new model, packet view with guardrails and sensitivity |
| `/approvals` | approvals | Gate queue, exact scope, approve/reject with conditions and expiry |
| `/agents` `/agents/[slug]` | agents | 22 agents by division: playbook, skills, queue, tasks, activity |
| `/markets` | markets | Dauphin/Cumberland/Perry, three track profiles, exclusions, confirmation questions |
| `/sources` | sources | PA open-data register, pull records, safe pull checklist |
| `/intake` | intake | CSV import from the 12 supplied templates, staging + promotion, sample workflow |
| `/audit` | audit | Append-only activity, gate refusals |

## 10. Workflow

`found → screened → hold|pass → outreach_approved → contacted → responded → qualified →
underwriting → presented → offer_approved → under_contract → feasibility → entitlement →
construction → disposition → closed|lost`

Stage transitions are service functions that check required evidence (doc 1 §4) and write
a Task for the next owner. `outreach_approved` requires an approved `outreach_campaign`
gate; `offer_approved` requires an approved `price_or_terms` gate over the exact offer.

## 11. Tests and acceptance

- Unit: underwriting math + every guardrail; scorecard missing-evidence behaviour; gate
  hash/expiry logic; parcel-key normalization and dedupe; CSV header validation.
- Integration: sample-record workflow against a temp SQLite DB — intake, screening,
  score, underwrite, approval packet, outreach refused before approval, permitted after,
  handoff task created.
- Acceptance: `npm run typecheck`, `npm run test`, `npm run build` clean; sample record
  visible and badged; no external contact path exists without an approval row.

## 12. Deliberate non-goals for v1

No LLM chat inside the workspace (no model key, and agents here are workflow roles, not
chatbots); no live scraping of county sites; no auth/multi-tenant layer (single-operator
local system — documented before any team deployment); no fabricated buyers, prices, or
Mission Land commitments.
