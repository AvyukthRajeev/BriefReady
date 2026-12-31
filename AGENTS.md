---
description: BriefReady folder placement, ownership, security, quality, and Git workflow rules
---

# BriefReady — Antigravity Folder & File Placement Rules

Before creating, moving, or editing ANY file, read this file and classify the change into ONE category below. Place the file ONLY in its designated folder. Never mix frontend, backend, AI, or shared code.

## Folder Ownership & Auto-Routing Map

1. **Frontend — Pages / Screens (`src/pages/`)**
   - Full route screens only (e.g., `Home.tsx`, `Login.tsx`, `Dashboard.tsx`, `Workspace.tsx`, `ClientPortal.tsx`).
   - Owner: **Eklavya** (`eklavya/frontend`).

2. **Frontend — Reusable UI Components (`src/components/`)**
   - Buttons, cards, chat bubbles, progress bar, 3-column brief view, task checklist items, modals, mind map nodes.
   - Owner: **Eklavya** (`eklavya/frontend`).

3. **Frontend — Helper Logic & API Clients (`src/lib/`)**
   - Browser-side utilities (`api.ts`, `update.ts`, Firebase client Auth init, formatting helpers). No React JSX.
   - Owner: **Avyukth / Eklavya**.

4. **Frontend — Mock / Sample Data (`src/mocks/`)**
   - Fake sessions, dummy messages, and placeholder tasks used during UI development.
   - Owner: **Eklavya** (`eklavya/frontend`).

5. **Backend — API Endpoints (`api/`)**
   - Vercel serverless functions only (`sessions.ts`, `session.ts`, `analyse.ts`, `answer.ts`, `followup.ts`, `submit.ts`, `requirement.ts`, `task.ts`, `scope.ts`).
   - One route per file.
   - Owner: **Deepika** (`deepika/backend`) — except `api/analyse.ts`, owned by **Omjit** (`omjit/ai`).

6. **Backend — Server Helpers & Auth (`api/_lib/`)**
   - Server-only code: `firebase.ts`, `auth.ts` (token verification & role checks).
   - Never import anything from `api/_lib/` inside `src/`.
   - Owner: **Deepika** (`deepika/backend`).

7. **AI & Prompt Logic (`api/_lib/`)**
   - `gemini.ts` (prompts, `analyseMessages`, `generateCheckpoints`, `diffScope`), `schema.ts` (Zod validation), `verify.ts` (deterministic exact-quote checker).
   - Owner: **Omjit** (`omjit/ai`).

8. **Shared Data Contracts (`shared/`)**
   - `types.ts` and `api.ts` (TypeScript interfaces used by both frontend and backend).
   - **Strict rule:** Ask Avyukth before modifying anything in `shared/`.

9. **Tests & Benchmarks (`tests/`)**
   - Unit tests (`update.test.ts`), Omjit's 10-case AI evaluation set, and QA scripts.
   - Owner: **Avyukth / Omjit**.

10. **Root Config & Security Files (`/`)**
    - `vercel.json`, `firestore.rules`, `.env.example`, `.gitignore`, `RULES.md`, `README.md`, `package.json`, `AGENTS.md`.
    - Owner: **Avyukth** (`main`).

## Mandatory Checks Before Every Commit
- **Never create random files in the root folder** or dump backend logic inside `src/`.
- **Never put server secrets** (`GEMINI_API_KEY`, Firebase Admin private key) in `src/` or any `VITE_*` variable.
- **Check branch ownership:** Only edit files in your assigned folders unless Avyukth approves.
- **Verify build:** Run `npm run build` after placing files and show the exact list of created/modified paths before committing.

## Engineering & Safety Rules
- Understand the existing project before changing code.
- Never delete or rewrite working features unnecessarily.
- Prefer clean, modular, maintainable code.
- Use responsive design for desktop, tablet and mobile.
- Follow the existing design system and colour palette.
- Check for security issues and validate user input.
- Never expose API keys, passwords or secrets in frontend code.
- Use meaningful variable and function names.
- Run relevant tests after making changes.
- Fix the root cause of bugs instead of hiding symptoms.
- Do not modify unrelated files.
- Never push to GitHub, deploy or make destructive changes without permission.
- Explain what changed and list any remaining issues.
- Do not claim a feature works unless you have verified it.

## Git & Integration Trigger Words
- **Only push to GitHub** when the user explicitly says **`Push`**.
- **Reconnect backend and frontend and update** only when the user explicitly says **`Merge`**.
