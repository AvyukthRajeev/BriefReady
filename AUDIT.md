# BriefReady — QA & Security Audit (`AUDIT.md`)

- **Live URL Audited:** https://briefreadylivenow.vercel.app (`HTTP 200`, `assets/index-3186buBf.js`, `/api/health` -> `{"ok":true,"status":"healthy"}`)
- **Commit Audited:** `d68ff09` (`main`)
- **Automated Checks:**
  - `npm run build` (`tsc --noEmit -p tsconfig.app.json && tsc --noEmit -p tsconfig.api.json && vite build`): **Passed** (`3.86s`, 0 errors)
  - `npx vitest run`: **Passed** (12/12 files, 72/72 tests)
  - `npm audit --omit=dev`: **9 vulnerabilities** (8 moderate via `firebase-admin -> uuid <11.1.1`, 1 high in `zod <4.6.6`)
  - Secret & Bundle Scan (`dist/assets/*.js`, `git ls-files`): **Clean** — no `GEMINI_API_KEY` or `FIREBASE_PRIVATE_KEY` in client bundle or tracked `.env*` files (`.env.example` only). `AIzaSy...` in bundle is the public Firebase Web SDK `VITE_FIREBASE_API_KEY`.

## System Inventory
- **Stack:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Flow (`@xyflow/react`), Three.js, Vercel Serverless (`/api/*.ts`, NodeNext), Firebase Admin + Firestore (`firestore.rules` denies all direct client read/write), Gemini (`@google/genai`), Zod.
- **Routes:** `/`, `/client`, `/dashboard`, `/intake/:token` (re-exports `ClientChat`), `/workspace/:token`, `/progress/:token`, `/proof`, `/verify/:id`, `*` (`404` `NotFound`).
- **API Endpoints:** `/api/health`, `/api/analyse`, `/api/answer`, `/api/approve`, `/api/chat`, `/api/faq`, `/api/followup`, `/api/proof-try`, `/api/readback`, `/api/requirement`, `/api/scope`, `/api/session`, `/api/sessions`, `/api/submit`, `/api/task`, `/api/verify`.
- **Mocked / Demo Parts:** `demo-intake` and `demo-workspace` use static/localStorage sample data (`src/mocks/conversations.ts`, `src/mocks/sampleSession.ts`, `src/mocks/precomputedSamples.json`) while `/api/analyse`, `/api/proof-try`, and `/api/faq` call live Gemini. Note: BriefReady does not implement payments/invoices; its core flow is scope extraction, Proof-or-Ask verification, client read-back, SHA-256 Brief v1 sign-off, and change-order logging.

---

## 1. Bug Table by Severity

| ID | Severity | Status | Steps to Reproduce | Expected | Actual | File & Line | Proposed Fix | Fix Status |
|---|---|---|---|---|---|---|---|---|
| `QA-01` | **P1** | Suspected | Freeze & click **Approve Brief v1** on a session, then open `/verify/:id` from a different browser or after a Vercel serverless cold start. | `GET /api/verify?id=...` loads receipt from persistent storage and verifies SHA-256 hash. | `receiptStore` is an in-memory `Map`; cold starts or different lambda instances return `404 Receipt not found` (only `localStorage` works on the same browser). | `api/approve.ts` (L14, L58), `api/verify.ts` (L18) | Persist receipts to Firestore `receipts` collection in `api/approve.ts` and read from Firestore when `receiptStore.get(id)` misses in `api/verify.ts`. | Open (Audit only) |
| `QA-02` | **P1** | Suspected | Send messages via `POST /api/chat` on a real Firestore session, then run `POST /api/analyse` on that session's `messages`. | Saved chat messages include `from: 'client' \| 'freelancer'` matching `shared/types.ts`. | `api/chat.ts` writes `sender` instead of `from`, which can break `m.from === 'client'` checks in `verify.ts` / `gemini.ts`. | `api/chat.ts` (L42–48) | Include `from: derivedSender` alongside `sender` in `POST /api/chat`. | Open (Audit only) |
| `QA-03` | **P2** | Suspected | Confirm a requirement via Phase 6 Read-Back (`Yes` -> `CLIENT_CONFIRMED`), then click **Generate Tasks** (`POST /api/task` `action: 'generate'`). | Both `CONFIRMED` and `CLIENT_CONFIRMED` non-deferred items generate approved tasks. | `api/task.ts` filters only `r.status === 'CONFIRMED'`, skipping `CLIENT_CONFIRMED`. | `api/task.ts` (L40–43) | Update filter to `(r.status === 'CONFIRMED' \|\| r.status === 'CLIENT_CONFIRMED')`. | Open (Audit only) |
| `QA-04` | **P2** | Confirmed (Audit) | Run `npm audit --omit=dev`. | Zero high-severity production dependency advisories. | `zod <4.6.6` (High: memory exhaustion on oversized collections) and `uuid <11.1.1` via `firebase-admin` (Moderate). | `package.json` (L17, L22) | Upgrade `zod` to patched v4 or latest `3.x` patch if compatible, and update `firebase-admin` post-hackathon. | Open (Audit only) |
| `QA-05` | **P3** | Suspected | Trigger demo rate limit (>5 calls in 10 min) on `POST /api/analyse` with `demo-intake`. | Error message matches actual `5 analyses per 10 minutes` limit. | Error text still says `'Demo AI rate limit reached (max 10 analyses per minute).'`. | `api/analyse.ts` (L11–12, L82) | Update error message string to `'Demo AI rate limit reached (max 5 analyses per 10 minutes).'`. | Open (Audit only) |
| `QA-06` | **P3** | Confirmed | Load `https://briefreadylivenow.vercel.app` at `375x812` mobile viewport across 6 routes rapidly in headless Chromium. | All assets load cleanly. | Two `fonts.gstatic.com` `.woff2` requests logged `net::ERR_ABORTED` on navigation abort (`consoleErrors=[]`, non-blocking fallback font used). | `index.html` (L11–15) | Harmless navigation-abort on rapid route change; no action needed. | Open (Audit only) |

---

## 2. Cleanup Table (Repo Hygiene)

| Path | Action | Reason | Proof | Risk |
|---|---|---|---|---|
| `public/favicon.svg` | Remove (optional) | Replaced by `/logo.jpg` in `index.html`. | `rg "favicon.svg" src/ index.html` returns 0 matches. | Low |
| `src/components/.gitkeep`, `src/lib/.gitkeep`, `src/mocks/.gitkeep`, `tests/.gitkeep`, `api/.gitkeep` | Remove (optional) | Empty 2-byte scaffold placeholders in non-empty folders. | `Get-ChildItem` shows 2B files in populated directories. | Low |
| `src/pages/Intake.tsx` | Keep | 1-line re-export of `ClientChat.tsx` preserving `/intake/:token` imports safely. | Imported/tested via `/intake/demo-intake` route. | N/A |

---

## 3. What Could Not Be Tested, and Why
1. **Interactive `chrome_devtools` MCP browser session:** Blocked because Chrome remote debugging (`DevToolsActivePort`) was not running on the host machine. Mitigated with headless Playwright Chromium checks on `https://briefreadylivenow.vercel.app` across all 6 routes at `1280x800` and `375x812` (`status=200`, `overflow=false`, `consoleErrors=[]`).
2. **Authenticated Firebase Auth & Multi-Tenant Firestore Isolation (`Client A` vs `Client B`):** Not executed live against production Firestore because no `QA_` test user credentials were provided and database writes/seeding were prohibited by audit rules. Verified statically via `api/_lib/auth.ts`, `api/requirement.ts`, `api/task.ts`, and `firestore.rules`.
3. **Payment / Invoice Business Rules:** Not applicable — BriefReady has no payment or invoice endpoints.

---

## 4. What to Fix in the Time Left (< 30 Minutes)
1. **Persist `/verify/:id` receipts to Firestore (`QA-01`, ~5 min):** Save receipts in `receipts` collection inside `api/approve.ts` and read from Firestore in `api/verify.ts` when `receiptStore` misses.
2. **Fix `from` field in `api/chat.ts` & `CLIENT_CONFIRMED` in `api/task.ts` (`QA-02`, `QA-03`, ~3 min):** Ensures 2-way Firestore chat messages and client-confirmed requirements flow cleanly into AI analysis and task generation.
3. **Align rate-limit message in `api/analyse.ts` (`QA-05`, ~1 min):** Update `"max 10 analyses per minute"` to `"max 5 analyses per 10 minutes"`.
