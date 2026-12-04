# Build state — 2026-12-04

## Decisions
- OpenBot clone at `../openbot-src` (v1.2.11). Docker/Bun/WSL unavailable → OpenBot kept as platform base + bot/skill pack target, not runtime.
- App: Next.js 16.5 + React 19.3 + TypeScript strict + Prisma 6.19.3 + SQLite + Tailwind 4 + Zod 4 + Vitest 5. Node 24, npm.
- Domain URL for later deployment: land-forge.com (user, 2026-12-04). Metadata configured; NOT deployed.
- No LLM chat, no scraping, no auth (single operator), documented as v1 non-goals.
- `export const dynamic = "force-dynamic"` in the root layout: every screen reads the live parcel database; the build never bakes a data snapshot.

## Done (verified)
- `prisma/schema.prisma` (27 models incl. Sequence), `prisma/dev.db` pushed, `prisma/seed.ts` works: 3 markets, 11 municipalities, 3 tracks, 22 agents.
- `content/agents/*.md` (22 playbooks), `content/skills/*/SKILL.md` (16 skills).
- Domain: evidence, underwriting (model 1.0.0 + guardrails + sensitivity), qualification (100-pt), screening (8 fatal flaws + track fit), gates (SHA-256 scope hash), parcel-key. 40 tests in 7 files pass.
- Services: approvals (resolved subjectRef/subjectHref), parcels (transition map, gate guards), screening, qualification, underwriting, outreach (sample/suppression blocks), agents, command, sources, audit, intake.
- Sample workflow: `src/server/sample-workflow.ts` + `scripts/run-sample.ts` → `L-0001`, `UW-0001` ($641K residual, presentable=false, blocker unverified_inputs), `APR-0001`, `OFR-0001`, `T-0006`. Integration test proves: sample contact refused, outreach refused before approval, refused for changed copy, permitted for exact approved action.
- Full UI: 15 routes (command center, pipeline, parcel detail, underwriting list/detail/new, approvals, agents list/detail, markets, sources, intake, audit, not-found, error).
- Server actions in `src/features/*/*.actions.ts`; `src/lib/action-result.ts` helpers.

## Verification (final gate)
- `npx tsc --noEmit`: clean.
- `npx vitest run`: 7 files, 40 tests pass.
- `npx next build --webpack`: 15 routes, all dynamic (`ƒ`).
- `npm run sample`: completes.
- `npm run smoke`: 11/11 page-data checks pass.

Notes: dev server cannot be reached over HTTP from the sandbox (loopback blocked), so the smoke script reads through the same services the pages use. `next dev` must use `--webpack`; Turbopack fails on the OneDrive junction (EPERM). OneDrive occasionally locks `.next` during sync — delete `.next` and rebuild if an EPERM appears; it is not a code error.

## Remaining (needs J. Barlek decisions)
1. Authentication + per-user audit identity before a second person gets access.
2. Postgres migration and Vercel deployment to land-forge.com — external actions requiring approval of the exact hosting/domain action.
