# QA Testing Guide (BriefReady)

This project uses two testing workflows:

1. **Microsoft Playwright (`@playwright/test`)** — fast, local, deterministic tests with **0 AI tokens**.
2. **QA Panda (`gzmagyari/qapanda`)** — optional AI-assisted exploratory QA (requires your own auth/API key).

## Quick Launch Shortcuts (`npm` scripts)

| Command | What it does | AI Usage |
| --- | --- | --- |
| `npm run test:e2e` | Runs all Playwright tests (desktop + mobile Chromium) | **None (0 tokens)** |
| `npm run test:e2e:headed` | Runs Playwright in visible browser mode | **None (0 tokens)** |
| `npm run test:e2e:ui` | Opens Playwright's interactive UI runner | **None (0 tokens)** |
| `npm run test:report` | Opens the generated HTML report (`qa-reports/playwright-html`) | **None (0 tokens)** |
| `npm run qa:panda` | Runs QA Panda CLI check / exploratory workflow (after install + auth) | **Uses your configured backend** |
| `npm run qa:all` | Runs Playwright E2E tests and checks QA Panda readiness | **None unless QA Panda is configured & invoked** |

> Tip: In VS Code / Antigravity, you can also run any script via the **NPM Scripts** panel without typing commands manually.

## Testing `/api/*` Endpoints

`npm run test:e2e` starts Vite (`http://127.0.0.1:5173`), which serves the React frontend only. To include the `/api/*` serverless stub tests, start `vercel dev` and set `QA_API_BASE_URL`:

```powershell
$env:QA_API_BASE_URL="http://127.0.0.1:3000"
npm run test:e2e
```

## QA Reports & Artifacts

- `QA_REPORT.md` — structured QA summary report (bug template, severity, reproduction steps, results).
- `qa-reports/playwright-html/` — Playwright interactive HTML report.
- `qa-reports/test-results/` — screenshots and traces captured on failed tests.

Both generated folders are excluded from Git via `.gitignore`.

## QA Panda Setup Status

Verified against `https://github.com/gzmagyari/qapanda` (`v0.2.6`):

- **CLI package check:** `npm install -g qapanda` currently returns `404 Not Found` on the public npm registry (`registry.npmjs.org`).
- **Official alternative:** Install the VS Code extension (`qapandaapp.qapanda-vscode`) or install from the official GitHub repo.
- **Required AI backend (choose one):**
  1. **Codex CLI + ChatGPT subscription:** `npm install -g @openai/codex` then `codex login`
  2. **BYOK API key:** OpenAI, Gemini API key (Google AI Studio — separate from a Google AI Pro subscription), Anthropic, OpenRouter, or a local OpenAI-compatible server.

> Note: No paid services, subscriptions, or API billing were enabled.
