# Security & Architecture Audit — Land Forge app + AI Agent Office

Date: 2026-12-05 · Scope: `jbarlek3-web/openbot-land-team` @ `608915f` (main, live on land-forge.com) and the
"AI-Agent-Land-Development-Office" package (GLB, .blend, viewer.html, audio, handoff log).
Method: code review of the auth gate, MCP and voice routes, Worker config, CSP, service worker and
dependencies; a non-invasive GET against the live `*.workers.dev` hostname (no spoofed headers, no writes);
local production build with a rendered check of the new `/office` page.

## Executive summary

The app's own auth code is careful (RS256 Access JWT verification, constant-time token compare,
fail-closed defaults). One configuration gap combined with one trusted header defeats it:
**the Worker is publicly reachable on `land-forge.jbarlek3.workers.dev`, outside the Cloudflare Access
app, and `src/proxy.ts` grants local trust from the client-controlled `X-Forwarded-Host` header.**
Together that is an unauthenticated path to every page and server action (including database writes).
Both halves are fixed on this branch. Merging it to `main` deploys the fix.

## Findings (most severe first)

### C1 — Critical — Access bypass via workers.dev + `X-Forwarded-Host` (FIXED on this branch)
- Evidence: `GET https://land-forge.jbarlek3.workers.dev/` returns the app's own `404 Not found`
  (text/plain, 9 bytes), so the Worker answers there with no Access in front. Static files are served
  too: `/brand/logo.png` and `/manifest.webmanifest` return 200 unauthenticated.
- `hostFrom()` preferred `x-forwarded-host` over `host`. A request to the workers.dev URL carrying
  `X-Forwarded-Host: localhost` would be classified local and passed straight through. (Not exercised
  against production; the code path and the existing test "trusts the forwarded host header" show it.)
- Fix:
  1. `wrangler.jsonc`: `"workers_dev": false`, `"preview_urls": false` — only land-forge.com (Access-gated) serves the Worker.
  2. `src/proxy.ts`: new `effectiveHost()` honours `X-Forwarded-Host` only when the direct `Host` is
     itself local (the real tunnel shape). A public host can no longer claim to be localhost.
  3. Defence in depth: `DISABLE_LOCAL_TRUST=1` in Worker vars removes the loopback/private bypass in production entirely.
  4. Three new regression tests in `src/proxy.test.ts` (spoofed localhost, spoofed private IP on a gated host, production flag).
- **Action after merge:** confirm in the Cloudflare dashboard (Workers → land-forge → Settings → Domains & Routes)
  that the workers.dev route shows Disabled, then re-run `curl -I https://land-forge.jbarlek3.workers.dev/` — expect it to stop answering.

### H1 — High — Office assets would have been public (PREVENTED)
Static assets are served by the Workers assets binding before `proxy.ts` runs. Until C1's config fix is
live, anything in `public/` (including the new 6.8 MB office GLB) is downloadable from workers.dev. The
office assets on this branch ship *with* the fix, and `public/_headers` marks them `Cache-Control: private`
so no shared cache stores gated content.

### H2 — High (availability) — Seeded dates unreadable; /messages returns 500 (FIXED on this branch, needs one command)
`scripts/export-d1-seed.mjs` wrote DateTime values as epoch-ms integers. Prisma's D1 adapter cannot read them
(P2023), so `/messages` (22 seeded threads) fails with a 500, locally reproduced. Fix: the exporter now writes
ISO-8601 text, and `migrations/0002_fix_epoch_datetimes.sql` converts existing integer dates in all 49 DateTime
columns (idempotent). Applied to production 2026-12-05 (44 thread/message dates + 3 market dates converted; verified 0 remaining).

### M1 — Medium — Duplicate `terra-agent/` tree has no auth gate
`terra-agent/` is a full copy of the app that has already drifted: it has no `src/proxy.ts`, no MCP feature,
and a different `db.ts`. If it is ever built or deployed by mistake it serves with no gate. Recommend deleting it
(or moving it to an archive branch) in its own PR. Not changed here to keep this change surgical.

### M2 — Medium — Dependency advisories (build/deploy tooling)
`npm audit`: 4 high (prisma CLI → `@prisma/config`, `effect`, `deepmerge-ts`) and 4 moderate
(`@opennextjs/cloudflare` → `@opennextjs/aws`, `terser`). These sit in the CLI and build chain rather than the
request path, but they run in Workers Builds with access to deploy credentials. Upgrade `prisma`/`@prisma/client`
together and `@opennextjs/cloudflare` in a dedicated PR, then re-run `npm run build:cf` and the smoke script.

### M3 — Medium — CSP allows inline scripts
Production `script-src 'self' 'unsafe-inline'`. With Access in front this is defence in depth, but a nonce-based
CSP (Next.js supports it via the proxy) would neutralise any future XSS. This branch adds only
`'wasm-unsafe-eval'` (Meshopt WebAssembly decoder; does not enable JS eval) and `blob:` in `connect-src`
(GLTFLoader decodes embedded textures through same-origin blob URLs; verified necessary in the render check).

### M4 — Medium — In-memory MCP sessions and rate limits on Workers
`/api/mcp` keeps sessions and per-IP counters in isolate memory. On Workers, consecutive requests can land on
different isolates, so a valid session can come back "Unknown or expired" and the limiter is per-isolate.
Correctness issue more than a hole (bearer token still required). Move to Durable Objects or the stateless MCP
transport when MCP use grows.

### L1 — Low — Rate-limit keys from `X-Forwarded-For`
`/api/mcp` and `/api/voice/session` key limits on `x-forwarded-for`, which a client sets freely. On Cloudflare use
`cf-connecting-ip`. Both routes are already behind Access or a bearer token.

### L2 — Low — Upstream error text returned to the browser
`/api/voice/session` returns the raw error message from the xAI token call. Log it server-side and return a fixed message.

### L3 — Low / hygiene
- `wrangler.jsonc` still labels the real D1 id as "PLACEHOLDER".
- `TerrainBackdrop.tsx` has `<feDistantLight elevation="">` (two console errors on every page).
- `next/image` request for `/brand/logo.png` returns 404 under `next start` (check under Workers).
- `build-terra.log` is committed.

### Office package review
- `viewer.html` loads three.js from jsDelivr via an import map — blocked by the app CSP and an unpinned
  third-party script source. The `/office` route bundles three.js from npm instead (no CDN).
- GLB sha256 matches the README (`f9523c41…`). Only the 6.8 MB web GLB and the greeting MP3 are added to the repo.
  The 44.6 MB full GLB and 71 MB `.blend` are kept out of git (GitHub warns at 50 MB; they belong in Git LFS or R2).
- The handoff log contains no secrets (MCP token was never printed). It does contain the owner email and the D1
  id, both already in `wrangler.jsonc`.

## What was verified
- `tsc --noEmit` clean; `next build` passes with `/office` in the route table.
- 78/78 unit tests pass, including 5 new office-contract tests and 3 new proxy anti-spoofing tests.
- Two DB integration suites (`workflow.integration`, `messages`) did not run here: they reset a throwaway SQLite
  file with `prisma db push --force-reset`, which Prisma refuses under an AI agent. Run `npm test` locally once.
- Rendered `/office` in headless Chrome (desktop 1440×900, mobile 390×844): model loads, 44 clips play, roof sign
  readable, roster selection highlights and links to `/agents/land-acquisition-manager`; no office console errors.
