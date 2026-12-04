# Import audit — Terra-Agent.zip

Reviewed before import into this repository (2026-12-04). This folder is the Next.js app ("Shadow Solutions OS") whose `npm run openbot:export` generates the `catalog/` and `skills/` pack at the repository root.

## What was checked

| Check | Result |
| --- | --- |
| Archive contents | 242 entries, no symlinks, no path traversal, no `node_modules`, `.next`, `.env` or database files. |
| Secrets | None found (xAI, OpenAI, GitHub, AWS key patterns, private keys). `.env.example` has an empty `XAI_API_KEY`. `.gitignore` excludes `.env*` and `*.db`. |
| Install scripts | `package.json` has no `preinstall`/`postinstall`. Only Prisma and esbuild ship install scripts. All 322 lockfile entries resolve to `registry.npmjs.org`. |
| Outbound network | Only `https://api.x.ai/v1/realtime/client_secrets` (server-side voice token mint). The other URLs are documentation links. |
| Dangerous calls | No `eval`, raw SQL, or `dangerouslySetInnerHTML`. `child_process` appears only in two integration tests that reset a test SQLite DB. |
| Typecheck | `tsc --noEmit` clean. |
| Tests | 11/13 files pass (57 tests). The 2 SQLite integration files were blocked by Prisma's AI-agent guard on `prisma db push --force-reset` and not run in the audit sandbox. Run them locally with `npm test`. |

## Findings

1. **No authentication (by design, single operator).** Every page, server action and `POST /api/voice/session` is open to anyone who can reach the port. Keep it on `localhost` or put it behind auth/VPN before any deployment. With an `XAI_API_KEY` set, an exposed instance lets others mint voice tokens on your account (rate limit: 10/min per `x-forwarded-for`, a header the client can spoof).
2. **Dependency advisories (`npm audit --omit=dev`): 1 moderate, 4 high.**
   - `csv-parse` < 7.0.2 (moderate, GHSA-8cw4-87c7-c6xx): prototype replacement through the `columns` path. Reachable: `src/features/intake/templates.ts` parses uploaded CSVs with `columns: true`. Upgrade to `csv-parse@^7.0.2` (major) and re-run the intake tests.
   - `effect` / `deepmerge-ts` via `prisma` / `@prisma/config` (high): these come with the Prisma CLI tooling. The fix is Prisma 7, a breaking upgrade.
3. **CSP allows `'unsafe-inline'` scripts in production** (`next.config.ts`). This is common with Next.js but weakens XSS protection. Moving to nonces would harden it.
4. **Service worker** caches only static assets and `/offline` and skips `/api/*`. No issue.
5. **Removed on import:** `npm-install.log`, a UTF-16 Windows install log. It was a build artifact.

`public/brand/logo.png` is 3.5 MB. Consider compressing it.
