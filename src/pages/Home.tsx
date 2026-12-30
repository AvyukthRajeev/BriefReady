import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DEMO_INTAKE_TOKEN, DEMO_WORKSPACE_TOKEN } from '../mocks/sampleSession.ts';

export default function Home() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  function handleNewProject() {
    setCreating(true);
    window.setTimeout(() => {
      navigate(`/intake/${DEMO_INTAKE_TOKEN}`);
    }, 350);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              B
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              BriefReady
            </span>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Demo mode · No API
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-20">
        <section className="mx-auto max-w-2xl text-center">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Turn messy client briefs into clear, actionable plans
          </h1>
          <p className="mt-4 text-base text-slate-600 sm:text-lg">
            Paste a client message, answer ranked clarification questions, and
            organize every requirement into Confirmed, Unclear, and Missing
            columns alongside a live task checklist.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleNewProject}
              disabled={creating}
              className="inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {creating ? 'Starting project…' : 'New project'}
            </button>
            <Link
              to={`/workspace/${DEMO_WORKSPACE_TOKEN}`}
              className="inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
            >
              Preview sample workspace
            </Link>
          </div>
        </section>

        <section className="mt-16 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
              Step 1
            </p>
            <h2 className="mt-2 text-base font-semibold text-slate-900">
              Capture the brief
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Paste the client&apos;s raw message and review the most important
              clarification questions first.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-600">
              Step 2
            </p>
            <h2 className="mt-2 text-base font-semibold text-slate-900">
              Clarify or defer
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Answer key gaps now or mark items as Decide later so nothing slows
              down kickoff.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
              Step 3
            </p>
            <h2 className="mt-2 text-base font-semibold text-slate-900">
              Execute with clarity
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Track Confirmed, Unclear, and Missing requirements next to the
              original message and task checklist.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
