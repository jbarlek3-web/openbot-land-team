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
