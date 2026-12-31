# BriefReady — AI Scope Gatekeeper

**BriefReady** turns informal, ambiguous client messages into evidence-backed, editable project briefs. Every confirmed requirement must be backed by an exact client quote verified deterministically by code (**"Proof or Ask"**); vague, negated, conflicting, or unverified claims are downgraded to `UNCLEAR` or `UNVERIFIED` and never generate approved deliverables.

- **Live App:** https://briefreadylivenow.vercel.app
- **GitHub Repo:** https://github.com/AvyukthRajeev/BriefReady

---

## The Problem & What Is Different

Freelancers lose hours and margin to vague requests like *"Modern website, 5 pages, ASAP"*. Standard AI chat summaries hallucinate missing pages or silently mark subjective preferences as confirmed scope.

**What BriefReady does differently:**
1. **Proof or Ask Verification (`api/_lib/verify.ts`):** Separates `CONFIRMED`, `CLIENT_CONFIRMED`, `UNCLEAR`, `MISSING`, `UNVERIFIED`, and `CLARIFIED_PENDING_REVIEW`. Enforces clause-aware negation guards (English & Hinglish: `not`, `no`, `without`, `never`, `nahi`, `mat`, `bina`), value equivalence (`Five` = `5`, `40k` = `40,000`, `1 lakh` = `1,00,000`), contradiction logging, and deterministic prompt-injection blocking.
2. **Client Read-Back Card:** Clients verify extracted items (`Yes` → `CLIENT_CONFIRMED`, `No`/`Change` → opens clarification while keeping `UNCLEAR`).
3. **Tamper-Evident Scope Receipt (SHA-256):** Freezes Brief v1 and computes a canonical SHA-256 hash verifiable at `/verify/:id` (*shows content changes, not who agreed*).

---

## 60-Second Demo Steps

1. Open **`/`** and choose **I'm a Freelancer** (`/dashboard`), **I'm a Client** (`/client` WhatsApp-style chat), or scroll to the **Interactive Brief Sandbox** and click **60-second demo →** (creates an isolated per-visitor demo workspace with **Reset Demo Data**).
2. In **`/client`**, click **`+ Put a Request`**, paste a vague brief (e.g., *"I want a clinic app, modern design, 5 pages in 2 weeks"*), click **Analyse Request with AI**, and confirm items in **"Here's what I understood"**.
3. Open **`/workspace/demo-workspace`**, inspect the **Brief Evidence Graph**, click **Freeze Brief** → **Approve Brief v1** → **Verify Receipt ↗** (`/verify/:id`).
4. Open **`/proof`** to inspect evaluation metrics and test adversarial inputs live in **"Try to fool it"**.

---

## Architecture

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Flow (`@xyflow/react`), Three.js (`Global3DBackground` lazy-loaded; skipped on low-end CPUs and `prefers-reduced-motion`).
- **Backend:** Vercel Serverless Functions (`/api/*.ts`, NodeNext), Zod validation, distributed Firestore rate limiting (`api/_lib/rateLimit.ts` with in-memory fallback).
- **AI & Resilience:** Google Gemini (`@google/genai`) via `api/_lib/models.ts` (`gemini-3.5-flash-lite` primary → `gemini-3.5-flash` fallback), delimited untrusted prompt blocks, 8,000-char cap (`413`).
- **Database & Auth:** Firebase Admin + Firestore (`firestore.rules` denies all direct client reads/writes; role & owner guards enforced server-side).

---

## Verified Results

- **Production Build:** `npm run build` passed (`3.40s`, 0 TypeScript errors); lazy-loading reduced initial JS gzip from `379.02 kB` to `141.98 kB` (`-62.5%`).
- **Unit & Security Suite (`npx vitest run`):** **13/13 files passed (79/79 tests)** covering clause-aware negation, Hinglish, value equivalence, injection blocking, role isolation, SHA-256 receipt determinism/tampering, and FAQ/model resilience.
- **Playwright E2E (`npx playwright test`):** **10/10 tests passed** across desktop (`1280×800`) and mobile (`375×812`).
- **Live Gemini Eval (`docs/eval-results.json`, `gemini-3.5-flash-lite`):** **30** labelled cases (`not yet human-reviewed`), **0** unsupported confirmations, **31/31** quote-link validity. *(Note: unverified quotes are downgraded by code, so quote-link validity is not an accuracy score.)*

---

## Environment Variables (Names Only)

- **Server-side:** `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
- **Client-side:** `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`

---

## Limitations & AI Tools Used

- **Limitations:** Tamper-evident Scope Receipt (SHA-256) proves content integrity rather than legal identity; demo workspaces use `localStorage` isolation; `zod <4.6.6` and `firebase-admin -> uuid <11.1.1` advisories (`QA-04`) are mitigated via strict input caps (`8,000` chars) and bounded Zod arrays pending post-hackathon major upgrades.
- **AI Tools Used:** Google Gemini API (`@google/genai`), Antigravity, Claude, and ChatGPT for planning, implementation, and QA auditing.
