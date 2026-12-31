import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  AnalyseResponse,
  AnswerResponse,
  GetSessionResponse,
  SubmitResponse,
} from '../../shared/api.ts';
import type { Requirement, Session } from '../../shared/types.ts';
import { ClientDoubtBot } from '../components/ClientDoubtBot.tsx';
import { LanguageSwitcher } from '../components/LanguageSwitcher.tsx';
import { Starfield } from '../components/Starfield.tsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StatePanel.tsx';
import { CategoryTag, StatusBadge } from '../components/StatusBadge.tsx';
import { apiFetch } from '../lib/api.ts';
import {
  getSavedLang,
  saveLang,
  TRANSLATIONS,
  type LangCode,
} from '../lib/i18n.ts';
import { cloneSampleSession } from '../mocks/sampleSession.ts';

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
  const [lang, setLang] = useState<LangCode>(() => getSavedLang());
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
  const [clientTab, setClientTab] = useState<'intake' | 'progress'>('intake');

  useEffect(() => {
    let cancelled = false;
    async function loadSession() {
      if (!token) {
        setError('Missing invite token. Please sign in from the home page.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        if (token !== 'demo-intake') {
          const res = await apiFetch(`/api/session?token=${encodeURIComponent(token)}`);
          if (res.ok) {
            const data = (await res.json()) as GetSessionResponse;
            if (!cancelled) {
              setSession(data.session);
              setBriefText(data.session.messages.map((m) => m.text).join('\n\n'));
              setLoading(false);
            }
            return;
          }
        }
      } catch {
        // Fallback to sample session if API is unavailable
      }
      if (!cancelled) {
        const mock = cloneSampleSession();
        setSession(mock);
        setBriefText(mock.messages.map((m) => m.text).join('\n\n'));
        setLoading(false);
      }
    }
    void loadSession();
    return () => {
      cancelled = true;
    };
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

  async function handleAnalyze() {
    if (!briefText.trim()) {
      setBriefError('Please enter your project brief before continuing.');
      return;
    }
    setBriefError(null);
    setAnalyzing(true);
    try {
      if (token && token !== 'demo-intake') {
        const res = await apiFetch('/api/analyse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, text: briefText }),
        });
        if (res.ok) {
          const data = (await res.json()) as AnalyseResponse;
          setSession(data.session);
        }
      }
    } catch {
      // Keep local sample session on offline fallback
    }
    setAnalyzed(true);
    setAnalyzing(false);
  }

  function handleStartAnswer(req: Requirement) {
    setActiveAnswerId(req.id);
    setDraftAnswer(answers[req.id] ?? '');
    setDraftError(null);
  }

  async function handleSaveAnswer(reqId: string) {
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

    try {
      if (token && token !== 'demo-intake') {
        const res = await apiFetch('/api/answer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, requirementId: reqId, answer: cleaned }),
        });
        if (res.ok) {
          const data = (await res.json()) as AnswerResponse;
          setSession(data.session);
        }
      }
    } catch {
      // Local state already updated
    }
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

  async function handleSubmit() {
    if (!briefText.trim()) {
      setBriefError('Please enter your project brief before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      if (token && token !== 'demo-intake') {
        const res = await apiFetch('/api/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        if (res.ok) {
          const data = (await res.json()) as SubmitResponse;
          setSession(data.session);
        }
      }
    } catch {
      // Fallback to local confirmation
    }
    setSubmitted(true);
    setSubmitting(false);
  }

  const t = TRANSLATIONS[lang];

  function handleRetry() {
    setError(null);
    setLoading(true);
    window.setTimeout(() => {
      const mock = cloneSampleSession();
      setSession(mock);
      setBriefText((prev) => prev || mock.messages.map((m) => m.text).join('\n\n'));
      setLoading(false);
    }, 280);
  }

  return (
    <div className="relative min-h-screen text-slate-100">
      <Starfield />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#06050a]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-sm font-medium text-slate-400 transition hover:text-white"
            >
              ← BriefReady
            </Link>
            <span className="text-slate-700">/</span>
            <h1 className="text-sm font-semibold text-white">
              {t.clientPortal}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex items-center rounded-xl border border-white/15 bg-white/[0.05] p-0.5 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setClientTab('intake')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  clientTab === 'intake'
                    ? 'bg-pink-500/25 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Intake
              </button>
              <button
                type="button"
                onClick={() => setClientTab('progress')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  clientTab === 'progress'
                    ? 'bg-pink-500/25 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.projectProgress}
              </button>
            </div>
            <LanguageSwitcher
              lang={lang}
              onChange={(next) => {
                setLang(next);
                saveLang(next);
              }}
            />
            <span className="rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-3 py-1 text-xs font-semibold text-fuchsia-200">
              {t.client}
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {loading && <LoadingState label="Loading your client portal…" />}

        {!loading && error && (
          <ErrorState
            title="Could not load client portal"
            description={error}
            onAction={handleRetry}
          />
        )}

        {!loading && !error && !session && (
          <EmptyState
            title="No session found"
            description="Return to the home page and sign in with your invite link."
          />
        )}

        {!loading && !error && session && clientTab === 'progress' && (
          <section className="space-y-4 rounded-2xl border border-white/12 bg-white/[0.045] p-5 backdrop-blur-xl sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {t.projectProgress}
                </h2>
                <p className="text-xs text-slate-400">
                  Read-only live task status from your freelancer
                </p>
              </div>
              <span className="rounded-full border border-pink-500/35 bg-pink-500/15 px-3 py-1 text-xs font-semibold text-pink-200">
                {session.tasks.filter((tk) => tk.state === 'done').length} / {session.tasks.length} {t.tasksCompleted}
              </span>
            </div>

            {session.tasks.length === 0 ? (
              <EmptyState
                title="No tasks yet"
                description="Tasks will appear here once your freelancer starts scoping."
              />
            ) : (
              <ul className="divide-y divide-white/10">
                {session.tasks.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-3 py-3">
                    <span
                      className={`text-sm ${
                        task.state === 'done'
                          ? 'text-slate-500 line-through'
                          : 'text-slate-200'
                      }`}
                    >
                      {task.title}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        task.state === 'done'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : task.state === 'doing'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {task.state === 'done'
                        ? 'Done'
                        : task.state === 'doing'
                          ? 'In progress'
                          : 'To do'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {!loading && !error && session && clientTab === 'intake' && submitted && (
          <section className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-6 text-center backdrop-blur-xl sm:p-10">
            <h2 className="text-xl font-semibold text-white">
              Brief submitted to your freelancer
            </h2>
            <p className="mt-2 text-sm text-emerald-200">
              {resolvedCount} of {rankedQuestions.length} clarification questions
              addressed. Your freelancer will review and start scoping.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="inline-flex items-center justify-center rounded-xl border border-emerald-400/40 bg-white/[0.08] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500/25"
              >
                Edit my answers
              </button>
              <Link
                to="/"
                className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
              >
                Back to Home
              </Link>
            </div>
          </section>
        )}

        {!loading && !error && session && clientTab === 'intake' && !submitted && (
          <>
            <section className="rounded-2xl border border-white/12 bg-white/[0.045] p-5 backdrop-blur-xl sm:p-6">
              <h2 className="text-lg font-semibold text-white">
                {t.describeProject}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {t.describeProjectSub}
              </p>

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
                placeholder="Tell us what you need, your timeline, and any references…"
                className="mt-4 w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-500/25"
              />
              {briefError && (
                <p role="alert" className="mt-2 text-sm text-rose-400">
                  {briefError}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                  className="inline-flex items-center rounded-xl border border-pink-500/55 bg-white/[0.08] px-4 py-2 text-sm font-semibold text-white backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-pink-500/25 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {analyzing
                    ? t.checkingBrief
                    : analyzed
                      ? t.recheckQuestions
                      : t.showRankedQuestions}
                </button>
                <span className="text-xs text-slate-400">
                  Sample session: Harbor Roast Coffee
                </span>
              </div>
            </section>

            {analyzing && <LoadingState label="Ranking clarification questions…" />}

            {!analyzing && !analyzed && (
              <EmptyState
                title="Questions not generated yet"
                description='Click "Show ranked questions" above to see what needs clarification.'
                actionLabel="Show ranked questions"
                onAction={handleAnalyze}
              />
            )}

            {!analyzing && analyzed && (
              <section className="space-y-4">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      {t.rankedQuestionsTitle}
                    </h2>
                    <p className="text-sm text-slate-400">
                      {t.rankedQuestionsSub}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-pink-300">
                    {resolvedCount} / {rankedQuestions.length} {t.addressedLabel}
                  </span>
                </div>

                {rankedQuestions.length === 0 ? (
                  <EmptyState
                    title="No open questions"
                    description="Everything in your brief is already confirmed."
                  />
                ) : (
                  <ol className="space-y-3">
                    {rankedQuestions.map((req, index) => {
                      const savedAnswer = answers[req.id];
                      const isEditing = activeAnswerId === req.id;

                      return (
                        <li
                          key={req.id}
                          className="rounded-2xl border border-white/12 bg-white/[0.045] p-4 backdrop-blur-xl sm:p-5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-pink-500/20 text-xs font-semibold text-pink-200">
                              {index + 1}
                            </span>
                            <StatusBadge status={req.status} />
                            <CategoryTag category={req.category} />
                            {req.deferred && (
                              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                                Decide later
                              </span>
                            )}
                            {savedAnswer && !req.deferred && (
                              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                                Answered
                              </span>
                            )}
                          </div>

                          <p className="mt-3 text-sm font-medium text-white">
                            {req.clarificationQuestion}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Context: {req.value}
                          </p>

                          {savedAnswer && !isEditing && (
                            <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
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
                                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-500/25"
                              />
                              {draftError && (
                                <p role="alert" className="text-xs text-rose-400">
                                  {draftError}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveAnswer(req.id)}
                                  className="rounded-lg border border-pink-500/50 bg-pink-500/25 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-pink-500/40"
                                >
                                  {t.saveAnswerBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveAnswerId(null);
                                    setDraftError(null);
                                  }}
                                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
                                >
                                  {t.cancelBtn}
                                </button>
                              </div>
                            </div>
                          )}

                          {!isEditing && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handleStartAnswer(req)}
                                className="rounded-lg border border-pink-500/45 bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-pink-500/25"
                              >
                                {savedAnswer ? t.editAnswerBtn : t.answerBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleDefer(req.id)}
                                className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/10"
                              >
                                {req.deferred ? t.undoDecideLaterBtn : t.decideLaterBtn}
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}

                <div className="flex justify-end border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="inline-flex items-center justify-center rounded-xl border border-pink-500/55 bg-white/[0.08] px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-pink-500/25 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? t.submittingBtn : t.submitBriefBtn}
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <ClientDoubtBot session={session} token={token} />
    </div>
  );
}
