# Shadow Solutions — Land Sourcing OS

Internal operating system for Shadow Solutions, J. Barlek's independent Central Pennsylvania land sourcing company. It turns the company manual into software: 22 agents with playbooks, a parcel-level pipeline, a residual land model with evidence labels, and human approval gates that refuse any external action without J. Barlek's decision on the exact scope.

The system never presents Shadow Solutions as another company, never fabricates deals, contacts, revenue or commitments, and keeps every unverified fact labelled `unverified`.

## Repository map

| Path | What it is |
| --- | --- |
| `shadow-solutions-os/` (this folder) | The runnable operating system: Next.js 16 app, Prisma data model, services, tests. |
| `../openbot-src/` | Clone of CopilotKit/OpenBot v1.2.11 (MIT). Platform base for bot/skill formats. Its server needs Docker, Bun and CopilotKit Intelligence, so it is not the runtime here. |
| `../brief/shadow-solutions-land-sourcing-company/` | The source brief: 14 documents, 22 agent playbooks, 16 skills, 12 CSV templates and the PA open-data checklist. |
| `openbot-pack/` | Generated drop-in OpenBot bots (22 YAML) and skills (16 `SKILL.md`), from `npm run openbot:export`. |

## Quick start

```powershell
npm install
npx prisma generate
npm run db:push      # creates prisma/dev.db
npm run db:seed      # 3 markets, 11 municipalities, 3 tracks, 22 agents
npm run sample       # fictional end-to-end record, no contact
npm run dev          # http://localhost:3010
```

Node 24 and npm are required. No Docker, Bun or WSL is needed for this app. The npm scripts pass `--webpack` because Turbopack cannot create junction points on Windows accounts without symlink privilege; remove the flag on machines where that works.

## Scripts

| Script | Effect |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js on port 3010 (webpack). |
| `npm run typecheck` | `tsc --noEmit`, strict with `noUncheckedIndexedAccess`. |
| `npm test` | Vitest: domain units plus the SQLite integration workflow. |
| `npm run db:push` / `db:seed` / `db:reset` | Prisma schema sync and seed; reset wipes and reseeds. |
| `npm run sample` | Runs the sample record through intake → screen → score → underwrite → approval → offer → handoff. |
| `npm run openbot:export` | Regenerates `openbot-pack/` from the agent catalog and playbooks. |

## Architecture

```
src/
  app/                    routes only: layout, command, pipeline, parcels, underwriting, approvals, agents, markets, sources, intake, audit
  components/             shell and UI primitives (server components; one client nav link)
  features/<module>/      types and pure domain logic, zod boundaries, services, server actions, feature components
  server/                 db singleton, audit writer, sequence generator, DomainError, sample workflow
  types/domain.ts         every enum, label and tone used across layers
  lib/                    formatting, form parsing, action-result helpers
prisma/schema.prisma      27 models; SQLite now, Postgres-ready (no SQLite-only features)
content/                  the 22 playbooks and 16 skills copied from the brief
```

Boundaries: pages read through services, never Prisma directly (except small read-only lookups for selects). Mutations go through `features/*/*.actions.ts` server actions, which parse form input, call a service, revalidate and redirect with a readable result. Business rules live in pure domain modules (`underwriting.ts`, `qualification.ts`, `screening.ts`, `gates.ts`, `parcel-key.ts`) and are unit tested without a database.

## Operating rules encoded in software

**Stages.** Leads start at `found` and move only through the transition map in `parcels.service.ts`. `presented` and `offer_approved` require an approved price gate; `outreach_approved` requires an approved outreach gate. Every move is audited.

**Evidence.** Every parcel, owner, underwriting input and source record carries one of nine evidence labels. `verified` requires a named source and a source date. Verified data is never inferred from a mailing list.

**Gates.** `approvals.service.assertGate` recomputes a SHA-256 hash of the exact scope (price, terms, speaker, expiry, blockers; or campaign, channel, copy version, sender, parcel). An approval matches only that hash, is unexpired and is approved or approved with conditions. Any changed value is refused and logged. The ten gates are defined in `types/domain.ts`.

**Sample records.** A parcel with `recordClass: "sample"` is badged in the UI, excluded from outreach even with an approval, and its contact attempt is refused in the service layer.

**Human authority.** J. Barlek decides every approval in `/approvals`. Agents never hire, spend, sign, publish, upload or contact on their own.

## The sample workflow

`npm run sample` (also a button on the command center) builds a fictional 42-acre Dauphin County tract and proves the chain without contacting anyone:

1. Intake creates `PA-DAUPHIN-SAMPLE-0001`, an owner, a lead `L-0001` and a screen task.
2. Screening records all eight fatal flaws clear and all four luxury track-fit criteria clear.
3. The 100-point scorecard scores 85/100 (exit verification and public utility evidence missing) and presents for underwriting.
4. The residual model runs 24 custom estate lots at $1.25M, 19% finished-lot ratio, $2.6M hard, $600K soft, 7% selling, 10% contingency, 20% profit. Result: $5.7M finished-lot value, $641K residual. It stays **not presentable** because inputs are unverified.
5. J. Barlek approves the $500K price with conditions, acknowledging blockers.
6. An internal offer is recorded as `approved_not_communicated`; a handoff task goes to the Feasibility Manager.

`src/server/workflow.integration.test.ts` repeats this against a temporary SQLite file and additionally proves: outreach is refused before approval, refused for changed copy after approval, and permitted for the exact approved action on a live record.

## Verification performed

- `npx tsc --noEmit`: clean.
- `npx vitest run`: 69 tests passing (13 files), including the SQLite integration workflow.
- `npx next build --webpack`: all routes compile and render dynamically (`ƒ`), so no page bakes a build-time database snapshot.
- `npm run sample`: completes with `UW-0001`, `APR-0001`, `OFR-0001`, `T-0006`.
- `npm run smoke`: 12 page-data checks pass, adding the message center (22 agent threads, scripted replies).

The dev server cannot be probed over HTTP from this machine's sandbox (loopback connections are blocked), so `scripts/smoke.ts` exercises the same service reads each page performs. Open `http://localhost:3010` after `npm run dev` for the rendered check.

## OpenBot pack

`npm run openbot:export` writes `openbot-pack/catalog/*.yaml` in OpenBot's bot format (id, name, title, role_description, avatar_seed, type, system_prompt, skills) and copies the shipped `SKILL.md` files. The README in that folder lists every bot and notes the skill names the brief references that are not shipped as `SKILL.md` files.

## PWA, message center and Grok voice

The app installs as a PWA (manifest, service worker, offline shell) and carries a message center at `/messages`: one standing thread per bot plus one standing thread per lead or deal, opened from the parcel or underwriting header. Agent replies are scripted excerpts of each bot's playbook, stored with `scripted = true` and labeled **Scripted**; nothing is sent externally. Sends are audit-logged with metadata only — message bodies never enter the audit detail.

In-app voice is Grok Voice (xAI) over WebSocket, push-to-talk, PCM16 at 24 kHz. It is **off until a key is configured**:

1. Create an API key at console.x.ai.
2. Add `XAI_API_KEY=...` to `.env` (gitignored; never commit it). Optional: `XAI_VOICE_MODEL`, `XAI_VOICE`.
3. Restart `npm run dev`. Open a thread, expand *Grok voice session*, hold to talk, release to send. The transcript can be saved as a voice note.

Without the key the session route returns 503 and the panel says so; it never falls back silently. Ephemeral client tokens are minted server-side (10/min) and never logged. CSP allows `api.x.ai` and `wss://api.x.ai` only, the microphone is limited to this origin, and the service worker never caches `/api/*` or CRM pages. The SQLite file holds owner and deal data: back up by copying `prisma/dev.db` with the app stopped, and keep the copy encrypted.

## Deploying to land-forge.com (Cloudflare Workers)

The app is converted for Cloudflare Workers via the OpenNext adapter
(`@opennextjs/cloudflare`) with a D1 database accessed through Prisma's D1
adapter. Local development and tests are unchanged: SQLite file via
`DATABASE_URL`. On Workers, `src/server/db.ts` builds a per-request Prisma
client from the `DB` D1 binding; the operator Basic-auth gate
(`src/proxy.ts`), approval gates, and MCP bearer-token check are unchanged.

Not yet deployed. Remaining steps, in order:

1. Log in: `npx wrangler login`.
2. Create the database: `npx wrangler d1 create land-forge`, then paste the
   printed `database_id` into `wrangler.jsonc` (replacing
   `REPLACE_WITH_D1_DATABASE_ID`).
3. Apply the schema: `npm run db:d1:migrate:remote`
   (runs `migrations/0001_init.sql`, generated from the Prisma schema).
4. Seed: `npm run db:d1:seed:export` (writes `prisma/d1-seed.sql` from a
   throwaway seeded SQLite database), then `npm run db:d1:seed:remote`.
5. Set secrets (never committed):
   `npx wrangler secret put OPERATOR_USERNAME`,
   `npx wrangler secret put OPERATOR_PASSWORD_SHA256` (SHA-256 hex of the
   operator password), `npx wrangler secret put MCP_API_TOKEN`, and
   optionally `XAI_API_KEY` for in-app voice. `APP_URL` and
   `PUBLIC_UI_HOSTS` are plain vars already in `wrangler.jsonc`. Without
   the operator secrets the public hosts fail closed with 503.
6. Deploy: `npm run deploy:cf` (OpenNext build + `wrangler deploy`).
7. Attach the custom domains `land-forge.com` and `www.land-forge.com` to
   the `land-forge` Worker (Cloudflare dashboard, or a `routes` entry in
   `wrangler.jsonc`). This requires the domain's DNS to be on Cloudflare;
   preserve the existing IONOS mail records (MX/SPF/DMARC/DKIM) when moving
   or adding records.
8. Verify: unauthenticated request to `https://land-forge.com` returns 401,
   operator login loads the 22 agents, `/api/mcp` rejects a missing/wrong
   bearer token, and a sample property runs through the approval gates.

Local Workers preview (uses a local D1, no Cloudflare account needed):
`npm run db:d1:migrate:local`, `npm run db:d1:seed:export`,
`npm run db:d1:seed:local`, then `npm run preview:cf`.

Schema changes after launch: edit `prisma/schema.prisma`, generate a new
migration with
`npx prisma migrate diff --from-schema-datamodel <old-schema> --to-schema-datamodel prisma/schema.prisma --script > migrations/000N_<name>.sql`,
apply it with `npm run db:d1:migrate:remote`, and keep the local SQLite
workflow in sync with `npm run db:push`.

Deployment itself is an external action and needs J. Barlek's approval of the exact hosting and domain action.

## Non-goals for v1

No live LLM chat inside the app yet (agent replies are scripted playbook excerpts; the OpenBot pack covers conversational agents), no automated scraping, no email/phone sending, no e-signature, no billing. Approval is a recorded decision in this system; actual sending, signing and spending stay human actions performed outside it.

## MCP connector (Muse)

The app exposes a Model Context Protocol server at `POST /api/mcp` so an MCP client such as Muse can work the lead database directly. Every call requires `Authorization: Bearer <MCP_API_TOKEN>`; without a configured token the route returns 503, and a wrong or missing token returns 401. Sessions expire after 30 minutes and the route allows 20 concurrent sessions and 240 requests per minute per IP.

Set the token in `.env` (gitignored) and restart:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
# add MCP_API_TOKEN=<value> to .env
npm run dev
```

Tools: `list_leads`, `get_lead`, `create_lead`, `advance_lead_stage`, `add_evidence`, `import_leads`, `list_import_batches`, `list_agents`. Mutations call the same services as the UI, so stage transitions, evidence requirements and the outreach and price gates apply unchanged, and the audit log records the actor as `Muse (MCP)`. No tool can contact an owner, set prices, sign or spend; those stay behind J. Barlek's approval gates in the app.

Verify the endpoint with `npx tsx scripts/mcp-smoke.ts` (reads `MCP_API_TOKEN` and optional `MCP_URL`). A typical MCP client entry:

```json
{"mcpServers":{"shadow-solutions-os":{"url":"http://localhost:3010/api/mcp","headers":{"Authorization":"Bearer <token>"}}}}
```

### Remote access (quick tunnel)

To let an MCP client reach the endpoint from another machine, put a Cloudflare quick tunnel in front of the app (no account needed):

```powershell
pwsh -File scripts/start-tunnel.ps1
```

The script downloads `cloudflared` on first use and prints a `https://<random>.trycloudflare.com` URL. Point the client at `<url>/api/mcp` with the same bearer token. The quick-tunnel URL is public and changes on every restart, so treat it as disposable: rotate it freely, and keep the token in `.env`.
Only `/api/mcp` is reachable from outside. `src/proxy.ts` treats any host that is not localhost or a private LAN address as public and answers 404 on every path except `/api/mcp`, so the single-user UI never becomes public through a tunnel, whatever the provider; local traffic is untouched. A real deployment host can be allowlisted later with `PUBLIC_UI_HOSTS` once the app has authentication. The endpoint also stays behind the bearer token and the route's session and rate limits.

### Local stdio connector (no tunnel)

When the MCP client runs on this same machine, skip the tunnel entirely. `scripts/mcp-stdio.ts` serves the same 8 tools over stdio:

```powershell
node --env-file=.env node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.json scripts/mcp-stdio.ts
```

The `--tsconfig` flag matters: without it, tsx resolves the `@/` path aliases from the current directory and fails when the client launches the process outside the repo. A stdio client entry uses absolute paths:

```json
{"mcpServers":{"shadow-solutions-os-local":{"command":"C:/Program Files/nodejs/node.exe","args":["--env-file","<repo>/.env","<repo>/node_modules/tsx/dist/cli.mjs","--tsconfig","<repo>/tsconfig.json","<repo>/scripts/mcp-stdio.ts"]}}}
```
