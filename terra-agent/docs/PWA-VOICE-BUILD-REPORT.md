# Shadow Solutions OS — PWA + Message Center + Grok Voice Build Report (Security-First)

**Date:** 2026-12-04
**Audience:** J. Barlek (operator) and the implementing agent
**Decision locked:** Local monolith, single operator ("just me for now"), SQLite, xAI Grok Voice for in-app AI voice. **The Grok phone/SIP API is removed from scope** (2026-12-04, per J. Barlek): no carrier number, no phone-number registration, no SIP webhook, no call bridge.
**Status:** Instruction set ready. No code from this report has been written yet.

---

## 1. Purpose and scope

Turn the existing `shadow-solutions-os` web app into an installable progressive web app with:

1. A **message center** where J. Barlek and the 22 bot personas communicate, with threads per bot and per lead/deal.
2. **In-app voice**: push-to-talk conversations with a Grok voice agent in the browser, transcripts saved to threads.
3. Keep the existing parcel CRM, pipeline, underwriting, approvals, and audit trail intact.

Phone calls are out of scope. Real PSTN calling via xAI's SIP phone-number API is removed; call notes, if needed, are captured as text or voice notes inside a thread.

Security is the organizing principle of this plan, not a cleanup phase. §3 defines the threat model and controls; every later phase lists the security work and security tests that must pass before the phase is accepted.

Deferred by design: hosted deployment (VPS was declined; the app runs locally), multi-user auth, outbound AI calling (removed with the phone API), and live LLM chat replies for the bots (canned playbook replies first).

---

## 2. What exists today

- Next.js 16.5 app (`shadow-solutions-os/`), React 19 server components + server actions, TypeScript strict, Prisma 6.19.3 on SQLite, Zod 4, Tailwind 4, Vitest 5.
- 27 Prisma models; 22 agents seeded with playbook text; parcel pipeline with stage gates, evidence labels, approvals with SHA-256 scope hashes, audit events.
- 15 routes, 40 passing tests, 11 page-data smoke checks, clean `tsc` and `next build`.
- Nothing in this report replaces those; it adds three domains: messages, in-app voice sessions, PWA shell.

---

## 3. Security model (read this before any code)

### 3.1 Assets to protect

| Asset | Where it lives | Why it matters |
|---|---|---|
| Owner/lead PII (names, addresses, phones, emails) | SQLite, pages, message threads | Real people; misuse is a legal and reputational risk |
| Voice-note transcripts | SQLite, threads | Contain personal data and deal terms |
| `XAI_API_KEY` | `.env` (server only) | Billable, full account access |
| Audit trail | SQLite | Non-repudiation of decisions |
| The machine itself | local desktop | It also holds the operator's files and browser sessions |

### 3.2 Threat actors and scenarios

| Threat | Scenario | Primary controls |
|---|---|---|
| Internet attacker | Finds the dev server on a LAN | Bind dev server to localhost; no public tunnel required by this build |
| Malicious webpage | Loads the app in an iframe or exploits XSS | CSP, frame-ancestors, output escaping, no `dangerouslySetInnerHTML` on user data |
| Stolen browser token | Ephemeral token leaks from devtools | 300-second expiry, single-session scope, key never sent to browser |
| Prompt injection via CRM data | A lead note contains instructions the voice agent obeys | No tools on the in-app voice session by default; data-as-data prompt contract |
| Dependency compromise | Malicious npm package in a new dependency | Lockfile committed, `npm audit` gate, minimal dependency additions |
| Local malware / other user account | Reads `.env`, SQLite, or transcripts | OS user separation, file permissions, encrypted backups, no plaintext keys in logs |
| Operator error | Deletes the database or pushes a secret | Backups, `.gitignore`, secret scanning before commits |

### 3.3 Security invariants (never violated)

1. `XAI_API_KEY` exists only in `.env` and server code. It never appears in client bundles, URLs, logs, or git.
2. Every form and API input is parsed by a Zod schema before use; failures return a readable error and write nothing.
3. PWA caching never stores HTML with CRM data, `/api/*` responses, or authenticated pages; only static assets and the offline shell.
4. The in-app voice agent gets no tools (no web search, no function calls) until a deliberate prompt-injection review approves them.
5. Every mutation writes an audit event (who, what, when, result).

### 3.4 Control catalog (implemented across phases)

| Area | Control | Phase |
|---|---|---|
| Secrets | `.env` gitignored; `import "server-only"` in every module that reads keys; `NEXT_PUBLIC_` never used for secrets | 3 |
| HTTP headers | CSP (`default-src 'self'`; `connect-src 'self' wss://api.x.ai https://api.x.ai`; `media-src 'self' blob:`; `worker-src 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: microphone=(self)` | 1 |
| PWA | Cache allowlist; versioned cache; no API caching; `scope: "/"`; update flow | 1 |
| Input | Zod on all server actions and routes; length caps (message ≤ 20k chars, transcript ≤ 200k) | 2, 3 |
| Rate limits | In-memory token bucket: 10/min on `/api/voice/session`, 60/min on message sends | 2, 3 |
| Voice | Ephemeral token 300 s; mic only on user gesture; audio not stored; transcripts stored with retention note | 3 |
| Data at rest | SQLite outside `public/`; daily encrypted backup (Windows EFS/BitLocker or 7-Zip AES); restore test monthly | 5 |
| Dependencies | `npm audit --omit=dev` gate; lockfile committed; new deps require justification | every phase |
| Logging | Structured logs without secrets or full PII; audit table for decisions | every phase |
| Auth (hosted only) | Single operator login (passkey or password + TOTP), httpOnly/Secure/SameSite=Lax session cookie, CSRF double-submit, login rate limit | 6 |

---

## 4. Target architecture

```
Browser (PWA, installable)
  ├─ /messages  ── server actions ──> Next.js server (localhost:3010)
  ├─ Voice panel (WebSocket) ───────> xAI Realtime  wss://api.x.ai/v1/realtime
  │     ephemeral token from server      model=grok-voice-latest
  └─ service worker (static cache)

Next.js server
  ├─ /api/voice/session  → mints ephemeral token (XAI_API_KEY stays server-side)
  └─ Prisma/SQLite (threads, messages)
```

**Boundaries:** pages read through services, never Prisma directly. All mutations go through server actions with Zod parsing and audit events, as today. Grok calls live only in `src/features/voice/`; no other module talks to xAI.

---

## 5. Data model additions (Prisma)

```prisma
model Thread {
  id           String   @id @default(cuid())
  kind         String   // "agent" | "lead" | "deal" | "system"
  title        String
  agentSlug    String?  // one of the 22 catalog slugs
  leadId       String?  // Lead.leadId
  underwritingId String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  messages     Message[]
}

model Message {
  id        String   @id @default(cuid())
  threadId  String
  thread    Thread   @relation(fields: [threadId], references: [id])
  authorType String  // "user" | "agent" | "system"
  authorName String
  kind      String   // "text" | "voice_note"
  body      String
  transcript String? // for voice notes
  createdAt DateTime @default(now())
}
```

Notes: no audio is stored by default (only text). A `VoiceNote` is a `Message` with `kind = "voice_note"`; no separate table needed. No `CallLog` table — call notes are messages.

---

## 6. Feature specifications

### 6.1 PWA shell

- `public/manifest.webmanifest`: name "Shadow Solutions OS", short_name "Shadow OS", display `standalone`, theme `#1E3D32`, background `#F4F1E8`, icons 192/512 (maskable), start_url `/`, scope `/`.
- `public/sw.js`: network-first for page navigations with a cached `/offline` fallback; cache-first for `/_next/static/*` and font files; **never** cache `/api/*`, `/messages`, or any response with `Set-Cookie`. Version the cache (`shadow-os-v1`) and delete old caches on activate.
- `src/components/pwa/ServiceWorkerRegister.tsx`: registers the worker in production and on localhost; shows nothing.
- `src/components/pwa/InstallPrompt.tsx`: captures `beforeinstallprompt`, shows an "Install app" button in the sidebar.
- Installability works on `http://localhost:3010` because localhost is a secure context; no HTTPS needed until hosted.

### 6.2 Message center (`/messages`)

- Two-pane layout: thread list (bots, leads, deals) + conversation.
- New thread: pick an agent from the 22 catalog entries, or open one from a lead/parcel page ("Message about this lead").
- Composer: text, plus push-to-talk voice note (see 6.3), plus "canned replies" menu seeded from the agent's playbook text — one click sends an agent-authored message.
- Agent messages show a "Speak" button using the browser `speechSynthesis` (free, no key). Grok TTS can replace it later.
- All sends write an audit event (`message.sent`); messages are rendered as text, never HTML.

### 6.3 In-app Grok voice (browser)

- Server route `POST /api/voice/session` calls xAI `POST https://api.x.ai/v1/realtime/client_secrets` with `{ "expires_after": { "seconds": 300 } }` and returns `{ value, expires_at }`. The `XAI_API_KEY` never leaves the server. Rate limited to 10/min.
- Client opens `new WebSocket("wss://api.x.ai/v1/realtime?model=grok-voice-latest", ["xai-client-secret." + token])`.
- Session config: `session.update` with `voice` (default `"eve"`), `instructions` (agent persona), `turn_detection: { type: "server_vad" }`, `reasoning.effort: "none"` for low latency (default is `high`).
- Mic: `getUserMedia` on an explicit button press → AudioWorklet → 24 kHz mono PCM16 → base64 → `input_audio_buffer.append` events.
- Playback: `response.output_audio.delta` base64 PCM16 → AudioContext queue. Do not wait for the full response.
- Transcripts: `response.output_audio_transcript.delta/done`; on `response.done`, persist the exchange as a `voice_note` message in the selected thread (length-capped).
- No tools are enabled on the in-app session; `web_search` and other tools stay off (see §3.3).

---

## 7. Grok Voice reference (verified against xAI docs, 2026-12-04)

| Item | Value |
|---|---|
| Realtime WebSocket | `wss://api.x.ai/v1/realtime?model=grok-voice-latest` |
| Models | `grok-voice-latest`, `grok-voice-3.0`, `grok-voice-2.0` (deprecated) |
| Auth (server) | `Authorization: Bearer $XAI_API_KEY` |
| Auth (browser) | Subprotocol `xai-client-secret.<ephemeral token>` |
| Ephemeral token | `POST https://api.x.ai/v1/realtime/client_secrets` `{ "expires_after": { "seconds": 300 } }` → `{ value, expires_at }` |
| Voices (subset) | `eve` (default), `iris`, `atlas`, `perseus`, `celeste`, `rigel`, `leo`, ... (28 listed) |
| Pricing (docs) | Realtime $0.08/min; TTS $15 per 1M chars |
| Audio format | 24 kHz PCM16, base64 in `input_audio_buffer.append` / `response.output_audio.delta` |
| Key events | `session.created`, `session.updated`, `response.output_audio.delta`, `response.output_audio_transcript.delta/done`, `response.done`, `error` |
| Note | `conversation.item.input_audio_transcription.updated` is cumulative, not incremental; requires `audio.input.transcription.model = "grok-transcribe"` |

Official docs:
- https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech
- https://docs.x.ai/developers/model-capabilities/audio/ephemeral-tokens
- https://docs.x.ai/developers/rest-api-reference/inference/voice
- https://docs.x.ai/developers/model-capabilities/audio/voice

---

## 8. Build plan, phase by phase

Each phase ends with the full gate: `npx tsc --noEmit`, `npx vitest run`, `npx next build --webpack`, `npm run smoke`, and the phase's security tests. A phase is not "done" until its security tests pass.

### Phase 0 — Preparation (2 hours)

- Create branch `feat/pwa-voice`.
- Add `docs/` to the repo; confirm `.gitignore` covers `.env`, `*.db`, `.next`.
- Add `npm audit --omit=dev` to the gate script.
- Threat-model review: walk §3.2 with the operator; note any new scenarios.

**Security test:** `git check-ignore .env` returns the path (i.e., ignored).

### Phase 1 — PWA shell + headers (half day)

| File | Work |
|---|---|
| `public/manifest.webmanifest` | New |
| `public/sw.js` | New: network-first pages, cache-first static, allowlist only |
| `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png` | New |
| `src/components/pwa/ServiceWorkerRegister.tsx` | New |
| `src/components/pwa/InstallPrompt.tsx` | New |
| `src/app/layout.tsx` | Manifest link, components |
| `next.config.ts` | `headers()`: CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy |
| `src/components/shell/Sidebar.tsx` | Install button, Messages nav |

**Security tests:** response headers contain CSP and frame-ancestors; SW does not cache `/messages` or `/api/*`; manifest has no external origins.

### Phase 2 — Message center (1 day)

| File | Work |
|---|---|
| `prisma/schema.prisma` | Add `Thread`, `Message` |
| `src/features/messages/messages.types.ts` | Types |
| `src/features/messages/messages.schema.ts` | Zod: ids, title ≤ 200, body ≤ 20k, kind enum |
| `src/features/messages/messages.service.ts` | createThread, listThreads, getThread, sendMessage, listMessages |
| `src/features/messages/messages.actions.ts` | Server actions + audit events |
| `src/features/messages/components/*` | ThreadList, Conversation, Composer, CannedReplies |
| `src/app/messages/page.tsx` | Server page, `?thread=` param (validated) |
| `src/app/parcels/[parcelKey]/page.tsx` | "Message about this lead" link |
| `prisma/seed.ts` | Thread per agent (22) |

**Security tests:** oversized body rejected; unknown thread id returns 404 not a stack trace; message text rendered escaped; rate limit returns a readable error.

### Phase 3 — In-app Grok voice (1–2 days)

| File | Work |
|---|---|
| `src/features/voice/voice.types.ts` | Event and session types |
| `src/features/voice/voice.service.ts` | `createEphemeralToken()` — server-side fetch to xAI, `server-only` |
| `src/app/api/voice/session/route.ts` | POST → token; auth check, rate limit, no caching |
| `src/features/voice/components/VoiceAgent.tsx` | Mic capture (AudioWorklet), WS client, playback queue, transcripts |
| `src/features/voice/audio-worklet.ts` | PCM16 downsampler |
| `src/features/messages/components/Composer.tsx` | Push-to-talk, attaches transcript |
| `.env.example` | `XAI_API_KEY`, `XAI_VOICE_MODEL`, `XAI_VOICE` |

**Security tests:** route without server session → 401; route when `XAI_API_KEY` missing → 503 with a readable message; token value never appears in logs; WS URL built with subprotocol only.

### Phase 4 — Message center ↔ voice integration (1 day)

- Canned replies from playbooks; "Speak" via `speechSynthesis`.
- Voice note transcripts attach to threads.

**Security tests:** voice note over length cap truncated/rejected; transcript rendering escaped.

### Phase 5 — Hardening and operations (1 day)

- Daily encrypted SQLite backup script (`scripts/backup-db.ps1`), retention 14 days, restore documented and tested.
- Audit coverage review: every service mutation emits an event.
- `npm audit` clean or accepted with reasons.
- Log review: no secrets, no full PII in error paths.
- Incident runbook: key rotation, bridge restart (n/a), tunnel outage (n/a), SW cache purge.

**Security tests:** backup restores into a temp DB and smoke passes; audit table has one event per mutation in a scripted run.

### Phase 6 — Hosting (optional, needs approval)

- Postgres migration; auth (passkey or password + TOTP); secure cookies; login rate limit; HTTPS; HSTS; no dev server exposed to the LAN.
- Only after these: publish to land-forge.com.

### Phase 7 — Optional enhancements

- Grok TTS "Speak" (replace speechSynthesis).
- Tool calling: `lookup_lead` (read-only, allowlisted) for the voice agent, after a prompt-injection review.
- Live LLM replies for bots, with a chat model key and a prompt contract.

---

## 9. Configuration (`.env`)

```
DATABASE_URL="file:./dev.db"
XAI_API_KEY=            # server only
XAI_VOICE_MODEL=grok-voice-latest
XAI_VOICE=eve
```

`.env.example` contains names and comments only, never values.

---

## 10. Testing and acceptance

| Test | Type | Phase |
|---|---|---|
| Thread create/send/list; audit event written | Unit (service, temp SQLite) | 2 |
| Oversized/invalid input rejected with readable error | Unit | 2 |
| Canned reply sends as agent author | Unit | 2 |
| Ephemeral token route: 200 mocked, 502 on xAI failure, 401 without session | Route test | 3 |
| PWA: manifest fields, SW registration, no sensitive caching | Smoke | 1 |
| Headers: CSP, frame-ancestors, nosniff present | Route test | 1 |
| Backup restore + audit coverage | Script test | 5 |
| Full gate: tsc, vitest, build, smoke | CI command | every phase |

---

## 11. Security, legal, and cost notes

- **Key handling:** `XAI_API_KEY` only in `.env` and server code; browser gets 300-second ephemeral tokens. Never commit `.env`.
- **Recording:** default is no audio storage — transcripts only. Pennsylvania is commonly treated as an all-party consent state for recording; have counsel confirm before storing audio, and announce recording if it is ever enabled.
- **Caller data:** transcripts may contain personal information; they live in SQLite on this machine only.
- **Costs (from xAI docs):** $0.08/min realtime, $15 per 1M TTS chars. A 10-minute in-app voice session costs about $0.80.
- **Approval gates:** enabling billing and any outbound action are external actions that need J. Barlek's explicit approval.

---

## 12. Open decisions and unknowns

1. **Bot replies:** canned playbook replies now; live LLM replies need a chat model key (xAI chat or another) and a prompt contract — Phase 7 decision.
2. **Voice persona:** default `eve`; `atlas` (sales assistant) or `perseus` may fit land sourcing better — listen and choose.
3. **Hosting:** declined for now; Phase 6 exists if that changes.

---

## 13. What J. Barlek needs to provide

1. xAI API key (console.x.ai) with credits.
2. Approval to enable billing on the xAI account.
3. A decision on voice persona.
