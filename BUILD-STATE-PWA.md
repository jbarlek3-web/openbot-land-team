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

## Repo merge — 2026-12-04 19:00

Pulled `origin/main` (621ed72, merge of PR #1) into `feat/pwa-voice` with `--allow-unrelated-histories -X ours`. The merge adds three top-level directories: `terra-agent/` (the upstream Next.js app snapshot that generates the OpenBot pack), `catalog/` and `skills/` (the generated 22-agent, 16-skill pack). Every root file of the working app stays as-is. `terra-agent/` is a reference snapshot, not a build target; do not edit it, and do not run its Prisma integration tests against this database.

The import audit in `terra-agent/AUDIT.md` flags four high and one moderate dependency advisories (`effect`/`deepmerge-ts` via Prisma tooling, `csv-parse` < 7.0.2 in intake CSV parsing) and a 3.5 MB brand logo. Treat those as follow-ups before any deployment.
