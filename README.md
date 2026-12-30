# BriefReady

BriefReady turns a vague client message into an evidence-backed brief. It quotes requests verbatim, separates **Confirmed**, **Unclear**, **Missing**, and **Unverified** requirements, asks targeted follow-up questions, and prepares an editable brief, deliverables checklist, progress tracker, and mind map—without inventing details.

## Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, `react-router-dom`, `@xyflow/react`, Firebase Web SDK (`firebase`)
- **Backend:** Vercel Serverless Functions (`/api`)
- **Validation & Data:** Zod, Firebase Admin SDK (`firebase-admin` / Firestore)
- **AI:** Google Gemini API (`@google/genai`)
- **Testing:** Microsoft Playwright (`@playwright/test`), Vitest test suite (`tests/update.test.ts`)

## Folder Structure

```text
api/               Vercel serverless functions (501 stubs; freelancer routes require Bearer ID token)
  _lib/            Server-side helpers (auth, firebase, gemini, verify, schema)
shared/            Shared TypeScript contracts (types.ts, api.ts)
src/
  components/      Reusable UI components
  lib/             Client-side utilities (firebase, api, update)
  mocks/           Mock data for development
  pages/           Route views (Home, Intake, Workspace)
tests/             Playwright E2E tests (app.spec.ts) and unit tests (update.test.ts)
scripts/           Local QA helper scripts (qa-panda.mjs)
```

## Routes

- `/` — Home (Google Sign-In required to create a new project)
- `/intake/:token` — Client intake view (**no login required**)
- `/workspace/:token` — Freelancer workspace view (Google Sign-In required; owner-only check on API)

## API Endpoints

- `POST /api/sessions` — protected (Bearer token), returns `501` stub
- `GET /api/session?token` — returns `501` stub
- `POST /api/analyse` — returns `501` stub
- `POST /api/answer` — returns `501` stub
- `POST /api/submit` — returns `501` stub
- `POST /api/requirement` — protected (Bearer token), returns `501` stub
- `POST /api/task` — protected (Bearer token), returns `501` stub

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your values (never commit `.env` or `.env.local`):
   ```bash
   cp .env.example .env.local
   ```
   - **Server-side (Vercel Functions only, never `VITE_*`):** `GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
   - **Client-side (Firebase Web SDK):** `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
3. In **Firebase Console → Authentication → Sign-in method**, enable **Google** and add `localhost` and your Vercel domain under **Authorized domains**.
4. In **Vercel → Settings → Environment Variables**, add the same server and `VITE_FIREBASE_*` variables, then redeploy.
5. Run locally:
   ```bash
   npm run dev
   npm run build
   ```

## Testing

- `npm run test:e2e` — Playwright E2E tests (desktop + mobile Chromium, 0 AI tokens)
- `npm run test:e2e:headed` — Playwright in visible browser mode
- `npm run test:report` — open the HTML report (`qa-reports/playwright-html/`)
- `npm run qa:panda` — check QA Panda readiness / run CLI when installed

See [QA_TESTING.md](./QA_TESTING.md) and [QA_REPORT.md](./QA_REPORT.md) for details.

## Security

- `firestore.rules` denies all direct client reads and writes (`allow read, write: if false`). All database access goes through server-side Vercel functions using `firebase-admin`.
- Freelancer routes verify Firebase ID tokens from the `Authorization: Bearer <idToken>` header using `firebase-admin` (`api/_lib/auth.ts`).

## Team & Roles

- **Eklavya Sharma** (`eklavya/frontend`) – Frontend & UI/UX (`src/pages/`, `src/components/`, `src/mocks/`)
- **Deepika A** (`deepika/backend`) – Backend & Data / Firebase Firestore (`api/` except `api/analyse.ts`, `api/_lib/firebase.ts`, `api/_lib/auth.ts`)
- **Omjit Mitra** (`omjit/ai`) – AI & Prompt Engineering / Gemini API (`api/analyse.ts`, `api/_lib/gemini.ts`, `api/_lib/schema.ts`, `api/_lib/verify.ts`)
- **Avyukth Rajeev** (`main`) – Repo Management, Testing, Deployment & Pitch (`shared/`, `src/lib/`, `tests/`, root config)

## AI & External Tools Used

- **Product AI:** Google Gemini API (`@google/genai`) — server-side analysis (stubbed in scaffold).
- **Development Assistance:** Antigravity (Google DeepMind) used for project scaffolding, shared contracts, Playwright setup, auth wiring, and documentation.
- **Automated Testing:** Microsoft Playwright (`@playwright/test`) — runs locally with zero AI usage.

## Known Limits

- **Scaffold/stubs:** API routes return `501`, Firestore helpers (`createSession`, `getSessionByToken`, `saveSession`) and `analyseMessages` throw `Not Implemented`, and `Intake` / `Workspace` UI views are placeholders.
- **Ownership enforcement:** `assertOwner(session, uid, res)` is implemented in `api/_lib/auth.ts`, waiting to be wired into `api/session.ts`, `api/requirement.ts`, and `api/task.ts` once Firestore lookup is implemented.
- **Unit tests:** `tests/update.test.ts` uses Vitest, which is not yet installed in `package.json`.
- **Playwright config:** `playwright.config.ts` currently matches all files in `tests/`; run `npx playwright test tests/app.spec.ts` until `testMatch: '**/*.spec.ts'` is added or Vitest is installed.
- **QA Panda:** `npm install -g qapanda` currently returns `404` on npm; requires the VS Code extension (`qapandaapp.qapanda-vscode`) and a supported AI backend/key.

## Demo Reset Checklist

- [ ] **Git clean:** Verify `git status` shows no unintended local edits, and `.env.local` is ignored.
- [ ] **Secrets check:** Confirm no real API keys or private keys appear in tracked files or browser console output.
- [ ] **Firebase Auth:** Sign out of test Google accounts in the browser before starting the demo; confirm Google Sign-In works cleanly on the demo domain.
- [ ] **Firestore test data:** Clear any throwaway test sessions created during dry runs (never touch production/real client data).
- [ ] **Environment variables:** Confirm Vercel environment variables match the target project and redeploy if any were changed.
- [ ] **Build & smoke test:** Run `npm run build` and `npx playwright test tests/app.spec.ts` before presenting.
- [ ] **Browser state:** Open a fresh incognito/private window for the client intake link (`/intake/:token`) and keep the signed-in freelancer view on the laptop (`/workspace/:token`).
- [ ] **Backup plan:** Keep a sample vague client message ready to paste (and a second contradictory message if demonstrating conflict detection).
