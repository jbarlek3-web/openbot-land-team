# AI Agent Office — Enhancement & App Integration Plan

Owner: J. Barlek, Shadow Solutions · Written 2026-12-05 · Companion to `SECURITY-AUDIT-2026-12-05.md`

## Goal
Make the 3D office a working view onto the Land Forge app — the 22 robots *are* the 22 agents in the database —
without opening a new public surface or bypassing any approval gate.

## Phase 0 — Security precondition (this branch) ✅
workers.dev and preview URLs off; forwarded-host spoofing closed; production local-trust disabled. The office must
not ship without this, because static assets bypass the app's proxy.

## Phase 1 — Office in the app (this branch) ✅
| Piece | Where |
|---|---|
| Route `/office`, nav item under Company | `src/app/office/page.tsx`, `Sidebar.tsx` |
| Scene contract (node names, clip count, hashed asset, camera) | `src/features/office/office.config.ts` (+ tests) |
| three.js scene, lazy-loaded, progress + retry, WebGL fallback, tab-hidden pause, full disposal | `features/office/components/OfficeScene.tsx` |
| Roster, search, selection card with live queue count + link to agent record, greeting audio, pause | `features/office/components/OfficeWorkspace.tsx` |
| Assets: `public/assets/office/office-web-f9523c41.glb` (6.8 MB, sha-named), `welcome-agent22.mp3` | `public/_headers` sets private immutable caching |
| CSP: `'wasm-unsafe-eval'` (Meshopt), `blob:` in connect-src (GLB textures) | `next.config.ts` |

Data flow: server page reads `listAgents()` + `agentQueueCounts()` (D1) → passes only number/slug/name/division/queue
to the client → robot `AgentNN` ↔ catalog number NN ↔ `/agents/[slug]`.

## Phase 2 — Make the office reflect live work ✅ (items 1–4 done; 5 open)
1. **Status rings from data.** Colour each robot's ring by its queue (idle / has queue / blocked task / awaiting
   approval) using existing `task` and `approval` tables. New service `office.service.ts` → one query, no N+1.
2. **Approval beacons.** Robots whose next stage is gated show a beacon; clicking opens `/approvals` filtered to that
   agent. Read-only — approving still happens on the Approvals screen.
3. **Activity ticker.** Last 20 `activity` rows under the canvas, actor names mapped to robots (highlight on hover).
4. **Deep links.** `/office?agent=land-acquisition-manager` selects and frames that robot; add "View in office"
   on each agent page.
5. **Port remaining demo features** from the artifact demo: meeting mode (camera preset to the conference tables:
   Agent11/12/16/17), task-assignment panel wired to the real `task` table through the existing server action and
   audit log (actor = operator), per-robot status changes persisted rather than local-only.

## Phase 3 — Messaging & voice (after OpenBot endpoint is confirmed)
- Message tab on the selection card calls the existing messages service; replies stay labelled *Scripted* until a
  live model is wired. Never fake delivery.
- Kokoro-82M browser voice per robot (Apache-2.0) with speechSynthesis fallback; load the ONNX model only on first
  use and self-host it (CSP `connect-src 'self'`).
- Port the local MCP pilot tools (`list_office_agents`, `set_robot_status`, …) into `src/features/mcp/server.ts`
  behind the existing bearer token. MCP must never move a lead past a human gate.

## Phase 3b — Whole-app UI on Astryx ✅
Meta's Astryx design system (MIT, v0.7.19 pinned) now drives the app: AppShell + SideNav + TopNav frame
(phone drawer built in), neutral theme with dark default and a dark/light/system switch, and every shared
primitive (PageHeader, Card, Stat, badges, tables, banners, empty states, buttons) rebuilt on Astryx with the
same props, so all 20 routes moved together. Legacy colour names map onto Astryx tokens in `globals.css`;
native form inputs stay (server actions read FormData) with token-backed `.ui-*` styling.
Follow-ups: replace native selects/inputs with Astryx Selector/TextInput page by page; convert the
remaining hand-built list markup to Astryx List/Item.

## Phase 4 — Performance & visuals
- **Exposure pass (partly done).** Code now scales the GLB's lights to 25% (`OFFICE_LIGHTING.modelLightScale`); the floor still reads bright, so fix light units and the floor material in Blender with the `lighting` + `office-web-export` skills, then set the scale back to 1.
- **Was:** The interior reads bright/blown-out in software rendering. Test on a real GPU; if it holds,
  drop the added hemisphere/key light (the GLB already has 9 punctual lights) or set `toneMappingExposure ≈ 0.8`.
- **Mobile budget.** Offer a "lite" GLB (KTX2 textures, decimated props) for phones; pick by `navigator.deviceMemory`
  / viewport. Cap pixel ratio at 1.5 on mobile.
- **Asset hosting.** Move the full GLB and `.blend` to Git LFS or a private R2 bucket (R2 free tier; confirm before
  creating anything billable). Keep the web GLB as a static asset (well under the 25 MiB Workers asset limit).
- **Accessibility.** Roster is the keyboard path; add arrow-key navigation and announce selection via `aria-live`;
  honour `prefers-reduced-motion` by starting paused.

## Phase 5 — Hygiene from the audit
Delete `terra-agent/`; upgrade prisma + OpenNext; nonce-based CSP; `cf-connecting-ip` for rate limits; move MCP
sessions to Durable Objects; fix `feDistantLight`; remove `build-terra.log`.

## SEO note
land-forge.com is `noindex` and fully behind Cloudflare Access, so search content does not apply to the app or the
office. If a public marketing page for Shadow Solutions is wanted, build it as a separate public site so it never
shares the gated Worker.

## Release checklist (each phase)
1. `npm run typecheck && npm test && npm run build` (run `npm test` locally — the DB suites need it).
2. `npm run preview:cf` and open `/office`: model loads, walkers move, sign readable, zero console errors.
3. Merge to `main` → Workers Builds deploys. Verify behind Access on desktop + phone.
4. `curl -I https://land-forge.jbarlek3.workers.dev/` must not return the app.

## Visitor showcase (2026-12-05) ✅ code / ⏳ two Cloudflare steps
- `/visit` — public email gate (typed email + consent, honeypot, 5 tries per 10 min, same-origin POST to
  `/api/visit`). Sets an HttpOnly 30-day cookie; only the token's SHA-256 is stored. No IP stored.
- `/showcase` — read-only office with catalog roles only (no records, queues, approvals or app links).
  Every load is logged.
- `/visitors` (owner) — visitors per Eastern-time day, new vs returning, sign-ins, views; CSV at
  `/visitors/export?days=N`.
- Proxy: public paths allow GET/HEAD plus POST `/api/visit` only, and refuse any `Next-Action` header so
  owner server actions can't be reached through a public page.
- Before it works live:
  1. ✅ Done 2026-12-05 via the Cloudflare connector: 0002 date fix and 0003 visitor tables applied to
     production D1. Production had no `d1_migrations` tracker (it was built with `d1 execute --file`), so
     0001–0003 were recorded as applied; `npm run db:d1:migrate:remote` works from 0004 on.
  2. Cloudflare Zero Trust → Access → Applications → add a **Bypass** self-hosted app on `land-forge.com`
     (and `www`) for paths: `visit`, `showcase`, `api/visit`, `assets/*`, `_next/static/*`.
- Daily email digest: not built (report-page option chosen). Adding one needs an email provider
  (e.g. Resend) and a Workers cron trigger.
