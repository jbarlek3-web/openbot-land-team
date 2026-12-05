# PWA + voice build — working state

Plan of record: `docs/PWA-VOICE-BUILD-REPORT.md` (security-first, phone API removed 2026-12-04).
Grok facts are in that report §7. Do not re-research.

## Decisions
- Local monolith, single operator, SQLite.
- In-app Grok voice only; no SIP/phone API, no CallLog, no bridge.
- Threads/Message models; canned agent replies; speechSynthesis for "Speak".
- PWA: manifest + sw.js (static cache only) + install prompt.

## Progress
- Phase 0: git repo initialized in shadow-solutions-os, branch feat/pwa-voice, baseline commit.
- (update as phases land)

## Gates
- `npx tsc --noEmit`, `npx vitest run`, `npx next build --webpack`, `npm run smoke`.
- Windows: build may hit OneDrive EPERM on .next → delete .next, rebuild.

## Build log — 2026-12-04 (verified)

Phase 0: git repo on branch `feat/pwa-voice`; `.env` now ignored and untracked.

Phase 1: manifest, service worker (static assets + `/offline` only; never `/api/*` or CRM pages), install prompt, SW registration, offline page, CSP and security headers, `experimental.cpus: 1` for OneDrive reliability, brand icons generated from the supplied logo (`scripts/make-brand-icons.ps1`), PWA security tests.

Phase 2: Prisma `Thread`/`Message` (voice_note kind, `scripted` flag), messages types/schema/service/actions, deterministic playbook replies (decision-rights excerpt), `/messages` two-pane UI, Speak button, 22 seeded agent threads, 60/min/thread rate limit, audit metadata only, tests + smoke check.

Phase 3: server-only voice config/service, `POST /api/voice/session` (10/min, 503 when unconfigured, no-store), `VoiceSession` client (WS, ephemeral subprotocol token, AudioWorklet PCM16 24 kHz, playback queue, push-to-talk, transcript saved as voice note), `.env.example` XAI vars, tests.

Browser-verified: message send + ok banner + thread preview, scripted reply with SCRIPTED chip, voice panel fails closed ("Voice is not configured. Add XAI_API_KEY to .env and restart the app."). Live audio untested — no key configured, by design.

Brand: user-supplied hexagon logo, magenta fringe removed via .NET GDI+ (PIL blocked by sandbox). Icons: `public/icons/*`, logo: `public/brand/logo.png`, favicon: `src/app/icon.png`.

Environment quirks: OneDrive locks `.next` (delete + retry; `cpus: 1` avoids parallel mkdir EPERM); dev server must run unsandboxed with Chrome launched via `Start-Process` for My Browser; sandboxed shells cannot see host loopback; `server-only` aliased to a stub in Vitest; dev overlay issues come from browser tool DOM injection.

Phase 4 (verified in browser): `OpenThreadButton` posts `openThreadAction` from the parcel header ("Message about this lead") and underwriting header ("Message about this deal"). `openThread` resolves the subject: lead threads default to Agent 03 and title `Lead L-#### · parcelKey`; deal threads default to Agent 06 and title `Deal UW-#### · parcelKey`; reopening returns the same standing thread. The message list/detail label subject threads by record title with a `Lead thread · Agent 03` eyebrow. Tests: 69 total (13 files), including subject dedupe and unknown-subject rejection. README documents PWA/voice setup and backup guidance.

## Universal UI — 2026-12-04

Backdrop: Uiverse "breezy turkey" terrain (AatreyuShau, MIT) adapted in `src/components/shell/TerrainBackdrop.tsx`, rendered once by the root layout behind every route. Scoped ids `ss-terrain-octave-1/2`; fixed, aria-hidden, pointer-events none; the shell wrapper is `relative z-10`. Wrapper strength `--ss-terrain-strength` (default 0.24) keeps text contrast while preserving both source layers at their original 0.65/0.5 opacity. Card surfaces raised to white/80 for readability over it.

Cards: Uiverse "stupid mole" glow card (dylanharriscameron, MIT) adapted in `globals.css` on the shared `.card` class, so every Card/StatTile/agent tile gets it without markup changes. Source's 200x250 card and 150px red blob became percentage geometry (70% blob, 5px frame, 10px inner panel, 14px outer radius, 5s four-corner path). Glow colour `--ss-card-glow` defaults to forest `#3d5f3f`; white panel rgba(255,255,255,.95) + blur(24px) + 2px white outline. `prefers-reduced-motion` stops the animation. Content sits above the panel via `.card > * { z-index: 2 }`; outer padding 5px (Tailwind p-4 overrides on tiles).

Credits are kept as comments at both code sites per the Uiverse licence requirement. Browser-verified: command, agents grid, agent playbook, messages, parcel detail. Gates: tsc clean, 69 tests, build + smoke to confirm.

## Handoff — 2026-12-04 17:15 (next agent)

**State.** The universal UI work is committed locally as fd687e1 on branch `feat/pwa-voice`. Gates passed after the change: tsc clean, vitest 69/69 across 13 files, production build with `npx next build --webpack` (one OneDrive EPERM retry), smoke 12/12. The dev server runs at http://localhost:3010 as the unsandboxed service `job_UsALaS04`.

**In progress.** A visual design review with Playwright Firefox. Install it unsandboxed (`npx @playwright/mcp install-browser firefox` with escalation); the sandboxed run writes to a redirected AppData path the MCP server cannot see. Emulate `reducedMotion: reduce` before screenshots, otherwise the 5s card blob animation makes each screenshot time out at 5s. Screenshots at 1280 and 375 are checked for the command center, messages, pipeline and agents pages. For the parcel page, confirm the `[parcelKey]` format in `src/app/parcels/[parcelKey]/page.tsx` first; the APN URL returned the default layout title.

**Issues found, fix these next.**
1. Mobile header at 375px: the brand "Shadow Solutions" wraps to two lines and the "Sample records contact-blocked" pill wraps to two lines, so the sticky header grows. Fix in `src/app/layout.tsx` with a shorter pill label below `sm`, `whitespace-nowrap` on the brand, and `shrink-0` on the pill.
2. Messages thread list: titles truncate near 14 characters at 1280 because the full timestamp takes half the row. Shorten the timestamp format in `src/app/messages/page.tsx` (for example "Dec 4, 4:22 PM") or widen the list column, and keep the full title in a `title` attribute.
3. Stat tiles at 375px wrap labels unevenly ("Presentable packets" takes two lines, "Parcels on file" one). Try `grid-cols-1` below 420px or tighter label tracking.

**Notes.** The "N" badge and "1 Issue" chip in screenshots come from the Next dev overlay, not the app. The dev hydration warning comes from tool-injected attributes; production smoke passes. `_ref/` holds the user's UI/UX resource repo, is gitignored, and is a curated link list (fonts, colors, icons, design systems). The user invoked muapi-ui-design, stop-slop and web-design-reviewer: apply them as token/atomic consistency, copy cleanup (no em dashes, active voice) and this review workflow. No mockup image was generated.

**Remaining.** Fix the three issues, re-shoot 375 and 1280, then review agents, parcel detail, underwriting, approvals, intake, audit, markets and sources. Re-run all gates (clean `.next` before the build; retry on EPERM). Commit and push.

## Terra Agent UI adopted — 2026-12-04 19:13

The user rejected the light Shadow Solutions UI and pointed at the repo's `terra-agent/` snapshot as the app to run. The root app now uses that snapshot: dark theme (`#0A1622`), Space Grotesk body and Orbitron display type, cyan/green accents, the scoped terrain backdrop and glow cards retuned for dark surfaces. `src/`, `public/`, `content/`, `docs/`, `scripts/`, the Prisma schema/seed and the root config files come from `terra-agent/`; schema and seed were byte-identical to the previous app, so `prisma/dev.db` carried over untouched. `terra-agent/` stays in the repo as the upstream copy.

One fix on adoption: Orbitron renders zero as a slashed square that reads as a checkbox at stat size, so `Stat` values now use IBM Plex Mono digits with tabular numerals (`src/components/ui/primitives.tsx`). The pre-swap state is tagged `pre-terra-app`.

Verified after the swap: tsc clean, vitest 69/69 (13 files), `next build --webpack` OK, smoke 12/12, and the dev server renders the Terra command center.

## MCP connector for Muse — 2026-12-04 19:23

Added a Model Context Protocol server at `POST /api/mcp` (session-based Streamable HTTP, `src/app/api/mcp/route.ts`, tools in `src/features/mcp/server.ts`). Auth is a constant-time bearer check against `MCP_API_TOKEN` in `.env`; unconfigured returns 503, bad tokens 401, 240 requests per minute per IP, 20 sessions, 30-minute TTL.

Tools: `list_leads`, `get_lead`, `create_lead`, `advance_lead_stage`, `add_evidence`, `import_leads`, `list_import_batches`, `list_agents`. All mutations call the existing services, so transition rules, evidence rules and the outreach/price approval gates still block. The actor recorded is `Muse (MCP)`.

Debug note: a stateless transport answers initialize but leaves `tools/list` hanging, so the route keeps one transport per session. The first dev server left running from an earlier turn had broken stdio (EPIPE on route compile) and had to be killed (PID 25388) before MCP requests would complete. `scripts/mcp-smoke.ts` drives the official SDK client: it lists 8 tools and reads the sample lead.

Muse connector registered in Manus as `shadow-solutions-os` (uid 5900b0f1-e6fd-46fb-abe6-925791c87ca2, mcp/http form, `http://localhost:3010/api/mcp`, bearer header). It needs the app running on port 3010; a Manus gateway that cannot reach the host's localhost will not connect, so remote use needs a tunnel or deployment first.

Remote access (2026-12-04 19:36): cloudflared 2026.12.0 at `%LOCALAPPDATA%\cloudflared\cloudflared.exe`; the running quick tunnel points at `http://localhost:3010` and the Manus connector `shadow-solutions-os` (uid 5900b0f1) now uses its public URL. `src/proxy.ts` (Next 16 proxy convention) returns 404 for every path except `/api/mcp` when the Host is a `.trycloudflare.com` name; 5 tests in `src/proxy.test.ts`. Restart with `pwsh -File scripts/start-tunnel.ps1`; the URL changes each time, then update the connector with `manus-config connector update --file <patch.json>` (`{uid, serverUrl}`; omitted headers are preserved).

Stdio + host-agnostic gate (2026-12-04 21:55): Cloudflare quick tunnels hit a persistent 429 after several restarts (Tunnelstore quota), localhost.run's banner is a TUI that hides the URL from redirection, and pinggy now demands SSH auth. Added `scripts/mcp-stdio.ts` (stdio transport, same 8 tools) and the Manus connector `shadow-solutions-os-local` (uid bd9b676d-7d54-4682-b107-8104f9c9ff7b, command `C:\Program Files\nodejs\node.exe`, args include `--env-file`, tsx CLI, `--tsconfig`, script). The `--tsconfig` flag is required because tsx resolves `@/` aliases from the cwd. `src/proxy.ts` is now host-agnostic: any host that is not localhost/private LAN gets 404 except `/api/mcp`, with `PUBLIC_UI_HOSTS` as a future allowlist; 7 tests. The HTTP connector `shadow-solutions-os` (uid 5900b0f1) is back on `http://localhost:3010/api/mcp` until a tunnel URL is available. Dev server now runs detached (cmd wrapper pid in `%LOCALAPPDATA%\cloudflared\dev.pid`) because session services are stopped by the job runner after about an hour.
