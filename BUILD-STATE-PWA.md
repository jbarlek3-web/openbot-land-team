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
