import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Requirement, Session } from '../../shared/types.ts';
import { EmptyState, ErrorState, LoadingState } from '../components/StatePanel.tsx';
import { CategoryTag, StatusBadge } from '../components/StatusBadge.tsx';
import {
  DEMO_WORKSPACE_TOKEN,
  cloneSampleSession,
} from '../mocks/sampleSession.ts';

function rankQuestions(requirements: Requirement[]): Requirement[] {
  const priority: Record<Requirement['status'], number> = {
    MISSING: 0,
    UNCLEAR: 1,
    UNVERIFIED: 2,
    CONFIRMED: 3,
  };
  return requirements
    .filter((req) => req.clarificationQuestion && req.status !== 'CONFIRMED')
    .sort((a, b) => priority[a.status] - priority[b.status]);
}

export default function Intake() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  const [briefText, setBriefText] = useState('');
  const [briefError, setBriefError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);

  const [activeAnswerId, setActiveAnswerId] = useState<string | null>(null);
  const [draftAnswer, setDraftAnswer] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      if (!token) {
        setError('Missing session token. Please start a new project from Home.');
        setLoading(false);
        return;
      }
      const mock = cloneSampleSession();
      setSession(mock);
      setBriefText(mock.messages.map((m) => m.text).join('\n\n'));
      setLoading(false);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [token]);

  const rankedQuestions = useMemo(
    () => (session ? rankQuestions(session.requirements) : []),
    [session],
  );

  const resolvedCount = useMemo(() => {
    return rankedQuestions.filter(
      (q) => Boolean(answers[q.id]) || q.deferred,
    ).length;
  }, [rankedQuestions, answers]);

  function handleAnalyze() {
    if (!briefText.trim()) {
      setBriefError('Please enter your project brief before continuing.');
      return;
    }
    setBriefError(null);
    setAnalyzing(true);
    window.setTimeout(() => {
      setAnalyzed(true);
      setAnalyzing(false);
    }, 350);
  }

  function handleStartAnswer(req: Requirement) {
    setActiveAnswerId(req.id);
    setDraftAnswer(answers[req.id] ?? '');
    setDraftError(null);
  }

  function handleSaveAnswer(reqId: string) {
    const cleaned = draftAnswer.trim();
    if (!cleaned) {
      setDraftError('Please enter an answer or choose "Decide later".');
      return;
    }
    setAnswers((prev) => ({ ...prev, [reqId]: cleaned }));
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        requirements: prev.requirements.map((req) =>
          req.id === reqId ? { ...req, deferred: false } : req,
        ),
      };
    });
    setActiveAnswerId(null);
    setDraftAnswer('');
    setDraftError(null);
  }

  function handleToggleDefer(reqId: string) {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        requirements: prev.requirements.map((req) =>
          req.id === reqId ? { ...req, deferred: !req.deferred } : req,
        ),
      };
    });
    if (activeAnswerId === reqId) {
      setActiveAnswerId(null);
      setDraftError(null);
    }
  }

  function handleSubmit() {
    if (!briefText.trim()) {
      setBriefError('Please enter your project brief before submitting.');
      return;
    }
    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitted(true);
      setSubmitting(false);
    }, 350);
  }

  function handleRetry() {
    setError(null);
    setLoading(true);
    window.setTimeout(() => {
      const mock = cloneSampleSession();
      setSession(mock);
      setBriefText(mock.messages.map((m) => m.text).join('\n\n'));
      setLoading(false);
    }, 300);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-sm font-medium text-slate-600 transition hover:text-slate-900"
            >
              ← BriefReady
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-base font-semibold text-slate-900">Intake</h1>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Sample session
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {loading && <LoadingState label="Loading intake session…" />}

        {!loading && error && (
          <ErrorState
            title="Could not load intake"
            description={error}
            onAction={handleRetry}
          />
        )}

        {!loading && !error && !session && (
          <EmptyState
            title="No session found"
            description="Start a new project from the home screen to begin intake."
          />
        )}

        {!loading && !error && session && submitted && (
          <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center sm:p-8">
            <h2 className="text-xl font-semibold text-emerald-900">
              Brief submitted
            </h2>
            <p className="mt-2 text-sm text-emerald-800">
              {resolvedCount} of {rankedQuestions.length} clarification questions
              addressed (demo mode — no data sent to an API).
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to={`/workspace/${DEMO_WORKSPACE_TOKEN}`}
                className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
              >
                Open Workspace
              </Link>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="inline-flex items-center justify-center rounded-lg border border-emerald-300 bg-white px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                Back to Intake
              </button>
            </div>
          </section>
        )}

        {!loading && !error && session && !submitted && (
          <>
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Project brief
                  </h2>
                  <p className="text-sm text-slate-600">
                    Paste or edit the client&apos;s message below, then review
                    the ranked follow-up questions.
                  </p>
                </div>
              </div>

              <label htmlFor="brief-input" className="sr-only">
                Project brief message
              </label>
              <textarea
                id="brief-input"
                rows={5}
                value={briefText}
                onChange={(e) => {
                  setBriefText(e.target.value);
                  if (briefError) setBriefError(null);
                }}
                placeholder="Paste your client's project message here…"
                className="mt-4 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {briefError && (
                <p role="alert" className="mt-2 text-sm text-rose-600">
                  {briefError}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                  className="inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {analyzing ? 'Checking brief…' : analyzed ? 'Re-check questions' : 'Show ranked questions'}
                </button>
                <span className="text-xs text-slate-500">
                  Uses the fictional Harbor Roast Coffee sample session.
                </span>
              </div>
            </section>

            {analyzing && <LoadingState label="Ranking clarification questions…" />}

            {!analyzing && !analyzed && (
              <EmptyState
                title="Questions not generated yet"
                description='Click "Show ranked questions" above to review the prioritized follow-up questions.'
                actionLabel="Show ranked questions"
                onAction={handleAnalyze}
              />
            )}

            {!analyzing && analyzed && (
              <section className="space-y-4">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Ranked questions
                    </h2>
                    <p className="text-sm text-slate-600">
                      Missing items appear first, followed by unclear details.
                    </p>
                  </div>
                  <span className="text-sm font-medium text-slate-700">
                    {resolvedCount} / {rankedQuestions.length} addressed
                  </span>
                </div>

                {rankedQuestions.length === 0 ? (
                  <EmptyState
                    title="No open questions"
                    description="Everything in this brief is already confirmed."
                  />
                ) : (
                  <ol className="space-y-3">
                    {rankedQuestions.map((req, index) => {
                      const savedAnswer = answers[req.id];
                      const isEditing = activeAnswerId === req.id;

                      return (
                        <li
                          key={req.id}
                          className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                              {index + 1}
                            </span>
                            <StatusBadge status={req.status} />
                            <CategoryTag category={req.category} />
                            {req.deferred && (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                                Deferred
                              </span>
                            )}
                            {savedAnswer && !req.deferred && (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                                Answered
                              </span>
                            )}
                          </div>

                          <p className="mt-3 text-sm font-medium text-slate-900">
                            {req.clarificationQuestion}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Context: {req.value}
                          </p>

                          {savedAnswer && !isEditing && (
                            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                              <span className="font-medium">Your answer: </span>
                              {savedAnswer}
                            </div>
                          )}

                          {isEditing && (
                            <div className="mt-3 space-y-2">
                              <label htmlFor={`answer-${req.id}`} className="sr-only">
                                Answer for question {index + 1}
                              </label>
                              <textarea
                                id={`answer-${req.id}`}
                                rows={2}
                                value={draftAnswer}
                                onChange={(e) => {
                                  setDraftAnswer(e.target.value);
                                  if (draftError) setDraftError(null);
                                }}
                                placeholder="Write your answer…"
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                              />
                              {draftError && (
                                <p role="alert" className="text-xs text-rose-600">
                                  {draftError}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveAnswer(req.id)}
                                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                                >
                                  Save answer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveAnswerId(null);
                                    setDraftError(null);
                                  }}
                                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}

                          {!isEditing && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handleStartAnswer(req)}
                                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                              >
                                {savedAnswer ? 'Edit answer' : 'Answer'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleDefer(req.id)}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                              >
                                {req.deferred ? 'Undo decide later' : 'Decide later'}
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <Link
                    to={`/workspace/${DEMO_WORKSPACE_TOKEN}`}
                    className="text-center text-sm font-medium text-slate-600 transition hover:text-slate-900 sm:text-left"
                  >
                    Skip to Workspace →
                  </Link>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? 'Submitting…' : 'Submit'}
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
