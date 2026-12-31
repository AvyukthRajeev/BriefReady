import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  GetSessionResponse,
  TaskResponse,
  UpdateRequirementResponse,
} from '../../shared/api.ts';
import type { Requirement, Session, Status, Task } from '../../shared/types.ts';
import { ClientDoubtBot } from '../components/ClientDoubtBot.tsx';
import { LanguageSwitcher } from '../components/LanguageSwitcher.tsx';
import { RequirementsMindMap } from '../components/RequirementsMindMap.tsx';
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
import { draftUpdate, progress as calcProgress } from '../lib/update.ts';
import { cloneSampleSession } from '../mocks/sampleSession.ts';

interface FlaggedChange {
  id: string;
  text: string;
  afterFreeze: boolean;
  acknowledged: boolean;
}

const COLUMN_CONFIG: Array<{
  status: Extract<Status, 'CONFIRMED' | 'UNCLEAR' | 'MISSING'>;
  title: string;
  accent: string;
  emptyText: string;
}> = [
  {
    status: 'CONFIRMED',
    title: 'Confirmed',
    accent: 'border-t-emerald-400',
    emptyText: 'No confirmed requirements yet.',
  },
  {
    status: 'UNCLEAR',
    title: 'Unclear',
    accent: 'border-t-amber-400',
    emptyText: 'No unclear items remaining.',
  },
  {
    status: 'MISSING',
    title: 'Missing',
    accent: 'border-t-rose-400',
    emptyText: 'No missing requirements.',
  },
];

function renderHighlightedText(text: string, quote: string | null) {
  if (!quote) return text;
  const lowerText = text.toLowerCase();
  const lowerQuote = quote.toLowerCase();
  const matchIndex = lowerText.indexOf(lowerQuote);
  if (matchIndex === -1) return text;

  return (
    <>
      {text.slice(0, matchIndex)}
      <mark className="rounded bg-amber-400/25 px-1 py-0.5 font-medium text-amber-200 ring-1 ring-amber-400/40">
        {text.slice(matchIndex, matchIndex + quote.length)}
      </mark>
      {text.slice(matchIndex + quote.length)}
    </>
  );
}

export default function Workspace() {
  const { token } = useParams();
  const [lang, setLang] = useState<LangCode>(() => getSavedLang());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editStatus, setEditStatus] = useState<Status>('CONFIRMED');
  const [editError, setEditError] = useState<string | null>(null);

  const [frozen, setFrozen] = useState(false);
  const [frozenAt, setFrozenAt] = useState<string | null>(null);
  const [newRequestText, setNewRequestText] = useState('');
  const [newRequestError, setNewRequestError] = useState<string | null>(null);
  const [flaggedChanges, setFlaggedChanges] = useState<FlaggedChange[]>([]);

  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedReplyId, setCopiedReplyId] = useState<string | null>(null);
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setEditingId(null);
        setSelectedReqId(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const [taskPriorities, setTaskPriorities] = useState<Record<string, 'High' | 'Medium' | 'Low'>>({
    'task-1': 'High',
    'task-2': 'Medium',
    'task-3': 'High',
    'task-4': 'High',
    'task-5': 'Medium',
    'task-6': 'Low',
  });

  useEffect(() => {
    let cancelled = false;
    async function initialLoad() {
      if (!token) {
        setError('Missing workspace token. Please sign in from Home.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        if (token !== 'demo-workspace') {
          const res = await apiFetch(`/api/session?token=${encodeURIComponent(token)}`);
          if (res.ok) {
            const data = (await res.json()) as GetSessionResponse;
            if (!cancelled) {
              setSession(data.session);
              setLoading(false);
            }
            return;
          }
        }
      } catch {
        // Fallback to sample session
      }
      if (!cancelled) {
        setSession(cloneSampleSession());
        setLoading(false);
      }
    }
    void initialLoad();
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Refresh workspace every 5 seconds without wiping active user drafts
  useEffect(() => {
    if (!token || token === 'demo-workspace') return;
    const interval = window.setInterval(async () => {
      if (editingId !== null || newRequestText.trim().length > 0) return;
      try {
        const res = await apiFetch(`/api/session?token=${encodeURIComponent(token)}`);
        if (res.ok) {
          const data = (await res.json()) as GetSessionResponse;
          setSession(data.session);
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [token, editingId, newRequestText]);

  const selectedRequirement = useMemo(
    () => session?.requirements.find((r) => r.id === selectedReqId) ?? null,
    [session, selectedReqId],
  );

  const clarityScore = useMemo(() => {
    if (!session || session.requirements.length === 0) return 0;
    const confirmed = session.requirements.filter((r) => r.status === 'CONFIRMED').length;
    return Math.round((confirmed / session.requirements.length) * 100);
  }, [session]);

  const progress = useMemo(() => {
    if (!session || session.tasks.length === 0) return { done: 0, total: 0, percent: 0 };
    const done = session.tasks.filter((t) => t.state === 'done').length;
    const total = session.tasks.length;
    return { done, total, percent: Math.round(calcProgress(session.tasks)) };
  }, [session]);

  function startEdit(req: Requirement) {
    if (frozen) return;
    setEditingId(req.id);
    setEditValue(req.value);
    setEditStatus(req.status);
    setEditError(null);
  }

  async function saveEdit(reqId: string) {
    const cleaned = editValue.trim();
    if (!cleaned) {
      setEditError('Requirement text cannot be empty.');
      return;
    }
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        requirements: prev.requirements.map((req) =>
          req.id === reqId
            ? { ...req, value: cleaned, status: editStatus }
            : req,
        ),
      };
    });
    setEditingId(null);
    setEditError(null);
    try {
      if (token && token !== 'demo-workspace') {
        const res = await apiFetch('/api/requirement', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, id: reqId, value: cleaned, status: editStatus }),
        });
        if (res.ok) {
          const data = (await res.json()) as UpdateRequirementResponse;
          setSession(data.session);
        }
      }
    } catch {
      // Local state already updated
    }
  }

  function toggleTaskDone(taskId: string) {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((task) => {
          if (task.id !== taskId) return task;
          const nextState: Task['state'] = task.state === 'done' ? 'todo' : 'done';
          return { ...task, state: nextState };
        }),
      };
    });
  }

  async function setTaskState(taskId: string, state: Task['state']) {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((task) =>
          task.id === taskId ? { ...task, state } : task,
        ),
      };
    });
    try {
      if (token && token !== 'demo-workspace') {
        const res = await apiFetch('/api/task', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, action: 'update', taskId, state }),
        });
        if (res.ok) {
          const data = (await res.json()) as TaskResponse;
          setSession(data.session);
        }
      }
    } catch {
      // Local state already updated
    }
  }

  function handleAddNewRequest() {
    const cleaned = newRequestText.trim();
    if (!cleaned) {
      setNewRequestError('Please enter a client request before submitting.');
      return;
    }
    setNewRequestError(null);
    const id = `chg-${Date.now()}`;
    setFlaggedChanges((prev) => [
      { id, text: cleaned, afterFreeze: frozen, acknowledged: false },
      ...prev,
    ]);
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: [
          ...prev.messages,
          { id: `msg-${id}`, from: 'client', text: cleaned },
        ],
      };
    });
    setNewRequestText('');
  }

  function toggleAcknowledgeChange(changeId: string) {
    setFlaggedChanges((prev) =>
      prev.map((c) =>
        c.id === changeId ? { ...c, acknowledged: !c.acknowledged } : c,
      ),
    );
  }

  async function handleCopyUpdate() {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(draftUpdate(session));
      setCopied(true);
      showToast('Update copied to clipboard');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleCopyClientLink() {
    const intakeToken = token === 'demo-workspace' || !token ? 'demo-intake' : token;
    const url = `${window.location.origin}/intake/${encodeURIComponent(intakeToken)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast('Client invite link copied');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  }

  async function handleCopyPhase2Reply(change: FlaggedChange) {
    const reply = `Thanks for sharing this idea ("${change.text}"). Since Brief v1 is currently frozen, I've logged this as a Phase 2 scope addition so we can keep our current launch timeline on track. Let me know if you'd like a separate estimate for it!`;
    try {
      await navigator.clipboard.writeText(reply);
      setCopiedReplyId(change.id);
      window.setTimeout(() => setCopiedReplyId(null), 2000);
    } catch {
      setCopiedReplyId(null);
    }
  }

  async function handleCopyQuestion(req: Requirement) {
    if (!req.clarificationQuestion) return;
    try {
      await navigator.clipboard.writeText(req.clarificationQuestion);
      setCopiedQuestionId(req.id);
      window.setTimeout(() => setCopiedQuestionId(null), 2000);
    } catch {
      setCopiedQuestionId(null);
    }
  }

  function handleExportMarkdown() {
    if (!session) return;
    const confirmed = session.requirements.filter((r) => r.status === 'CONFIRMED');
    const unclear = session.requirements.filter((r) => r.status === 'UNCLEAR');
    const missing = session.requirements.filter((r) => r.status === 'MISSING');
    const md = [
      `# BriefReady Project Brief (${frozen ? 'Frozen v1' : 'Draft'})`,
      '',
      `Progress: ${progress.done}/${progress.total} tasks (${progress.percent}%)`,
      '',
      '## Confirmed Requirements',
      ...confirmed.map((r) => `- **${r.category}**: ${r.value}${r.exactQuote ? ` ("${r.exactQuote}")` : ''}`),
      '',
      '## Unclear Requirements',
      ...unclear.map((r) => `- **${r.category}**: ${r.value}`),
      '',
      '## Missing Requirements',
      ...missing.map((r) => `- **${r.category}**: ${r.value}`),
      '',
      '## Tasks',
      ...session.tasks.map((task) => `- [${task.state === 'done' ? 'x' : ' '}] ${task.title} (${task.state})`),
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'briefready-brief.md';
    a.click();
    URL.revokeObjectURL(url);
  }

  const t = TRANSLATIONS[lang];

  function handleRetry() {
    setError(null);
    setLoading(true);
    window.setTimeout(() => {
      setSession(cloneSampleSession());
      setLoading(false);
    }, 280);
  }

  return (
    <div className="relative min-h-screen text-slate-100">
      <Starfield />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#06050a]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-sm font-medium text-slate-400 transition hover:text-white"
            >
              ← BriefReady
            </Link>
            <span className="text-slate-700">/</span>
            <h1 className="text-sm font-semibold text-white">
              {t.freelancerWorkspace}
            </h1>
            <span className="hidden rounded-full border border-pink-500/35 bg-pink-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-pink-200 sm:inline-flex">
              {t.freelancer}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LanguageSwitcher
              lang={lang}
              onChange={(next) => {
                setLang(next);
                saveLang(next);
              }}
            />
            <button
              type="button"
              onClick={handleCopyClientLink}
              disabled={!session}
              className="inline-flex items-center rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:bg-white/12 disabled:opacity-50"
            >
              {copiedLink ? 'Link copied!' : t.copyClientLink}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !frozen;
                setFrozen(next);
                setFrozenAt(next ? new Date().toLocaleString() : null);
                setEditingId(null);
                showToast(next ? 'Brief v1 frozen' : 'Brief unfrozen');
              }}
              disabled={!session}
              className={`inline-flex items-center rounded-xl border px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition disabled:opacity-50 ${
                frozen
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                  : 'border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/12'
              }`}
            >
              {frozen ? t.unfreezeBrief : t.freezeBrief}
            </button>
            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={!session}
              className="inline-flex items-center rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:bg-white/12 disabled:opacity-50"
            >
              Export .md
            </button>
            <button
              type="button"
              onClick={handleCopyUpdate}
              disabled={!session}
              className="btn-premium inline-flex items-center rounded-xl px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {copied ? 'Update copied!' : t.copyUpdate}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {loading && <LoadingState label="Loading freelancer workspace…" />}

        {!loading && error && (
          <ErrorState
            title="Could not load workspace"
            description={error}
            onAction={handleRetry}
          />
        )}

        {!loading && !error && !session && (
          <EmptyState
            title="No workspace data"
            description="Return to the home page to open or create a workspace."
          />
        )}

        {!loading && !error && session && (
          <>
            {frozen && (
              <div
                role="status"
                className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-3 text-sm text-amber-200 backdrop-blur-md"
              >
              {t.frozenBanner}
{frozenAt && (
  <span className="ml-2 text-xs text-amber-300/80">
    (Frozen at {frozenAt} · Clarity: {clarityScore}%)
  </span>
)}
              </div>
            )}

            <section className="glass-card rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    {t.projectProgress}
                  </h2>
                  <p className="text-xs tabular-nums text-slate-400">
                    {progress.done} / {progress.total} {t.tasksCompleted}
                  </p>
                </div>
                <span className="text-sm font-bold tabular-nums text-pink-300">
                  {progress.percent}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-pink-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-12">
              <aside className="lg:col-span-4">
                <section className="rounded-2xl border border-white/12 bg-white/[0.045] p-4 backdrop-blur-xl sm:p-5">
                  <h2 className="text-sm font-semibold text-white">
                    {t.originalMessage}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {t.originalMessageSub}
                  </p>

                  {selectedRequirement && !selectedRequirement.exactQuote && (
                    <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-slate-300">
                      Selected requirement has no exact quote in the source message.
                    </p>
                  )}

                  <div className="mt-4 space-y-3">
                    {session.messages.map((msg) => {
                      const quoteToHighlight =
                        selectedRequirement &&
                        selectedRequirement.sourceMessageId === msg.id
                          ? selectedRequirement.exactQuote
                          : null;

                      return (
                        <div
                          key={msg.id}
                          className={`rounded-xl border p-3.5 text-sm leading-relaxed transition ${
                            quoteToHighlight
                              ? 'border-amber-400/50 bg-amber-500/10 text-slate-100'
                              : 'border-white/10 bg-black/35 text-slate-300'
                          }`}
                        >
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                            {msg.from === 'client' ? 'Client' : 'Freelancer'}
                          </p>
                          <p>{renderHighlightedText(msg.text, quoteToHighlight)}</p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </aside>

              <section className="lg:col-span-8">
                <div className="grid gap-4 md:grid-cols-3">
                  {COLUMN_CONFIG.map((col) => {
                    const items = session.requirements.filter(
                      (req) => req.status === col.status,
                    );
                    return (
                      <div
                        key={col.status}
                        className={`rounded-2xl border border-t-2 border-white/12 bg-white/[0.045] p-3.5 backdrop-blur-xl ${col.accent}`}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-white">
                            {col.title}
                          </h2>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-slate-200">
                            {items.length}
                          </span>
                        </div>

                        {items.length === 0 ? (
                          <p className="rounded-xl border border-dashed border-white/15 px-3 py-6 text-center text-xs text-slate-500">
                            {col.emptyText}
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {items.map((req) => {
                              const isEditing = editingId === req.id;
                              const isSelected = selectedReqId === req.id;
                              return (
                                <li
                                  key={req.id}
                                  onClick={() => {
                                    if (!isEditing) {
                                      setSelectedReqId(isSelected ? null : req.id);
                                    }
                                  }}
                                  className={`cursor-pointer rounded-xl border p-3 transition ${
                                    isSelected
                                      ? 'border-pink-400/60 bg-pink-500/10 ring-1 ring-pink-400/30'
                                      : 'border-white/10 bg-black/35 hover:border-white/25'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <CategoryTag category={req.category} />
                                    {!isEditing && !frozen && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          startEdit(req);
                                        }}
                                        className="text-xs font-semibold text-pink-300 hover:text-pink-200"
                                      >
                                        Edit
                                      </button>
                                    )}
                                  </div>

                                  {isEditing ? (
                                    <div
                                      className="mt-2 space-y-2"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <textarea
                                        rows={3}
                                        value={editValue}
                                        onChange={(e) => {
                                          setEditValue(e.target.value);
                                          if (editError) setEditError(null);
                                        }}
                                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:border-pink-400 focus:outline-none"
                                      />
                                      <select
                                        value={editStatus}
                                        onChange={(e) =>
                                          setEditStatus(e.target.value as Status)
                                        }
                                        aria-label="Requirement status"
                                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white focus:border-pink-400 focus:outline-none"
                                      >
                                        <option value="CONFIRMED">Confirmed</option>
                                        <option value="UNCLEAR">Unclear</option>
                                        <option value="MISSING">Missing</option>
                                      </select>
                                      {editError && (
                                        <p className="text-xs text-rose-400">
                                          {editError}
                                        </p>
                                      )}
                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          onClick={() => saveEdit(req.id)}
                                          className="rounded-md bg-pink-500/30 px-2.5 py-1 text-xs font-semibold text-white hover:bg-pink-500/45"
                                        >
                                          Save
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingId(null);
                                            setEditError(null);
                                          }}
                                          className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-white/10"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      <p className="mt-2 text-xs leading-relaxed text-slate-200">
                                        {req.value}
                                      </p>
                                      {req.exactQuote && (
                                        <p className="mt-2 border-l-2 border-white/20 pl-2 text-[11px] italic text-slate-400">
                                          &ldquo;{req.exactQuote}&rdquo;
                                        </p>
                                      )}
                                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                        <StatusBadge status={req.status} />
                                        <div className="flex items-center gap-2">
                                          {req.clarificationQuestion && req.status !== 'CONFIRMED' && (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                void handleCopyQuestion(req);
                                              }}
                                              className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-slate-200 hover:bg-white/15"
                                            >
                                              {copiedQuestionId === req.id ? 'Copied!' : 'Copy question'}
                                            </button>
                                          )}
                                          {isSelected && (
                                            <span className="text-[11px] font-medium text-amber-300">
                                              Highlighted
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-white/12 bg-white/[0.045] p-4 backdrop-blur-xl sm:p-5">
                <h2 className="text-sm font-semibold text-white">
                  {t.newRequestTitle}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {t.newRequestSub}
                </p>
                <label htmlFor="new-request-input" className="sr-only">
                  New client request
                </label>
                <textarea
                  id="new-request-input"
                  rows={3}
                  value={newRequestText}
                  onChange={(e) => {
                    setNewRequestText(e.target.value);
                    if (newRequestError) setNewRequestError(null);
                  }}
                  placeholder="e.g., Can we also add a wholesale inquiry form?"
                  className="mt-3 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-500/25"
                />
                {newRequestError && (
                  <p role="alert" className="mt-1.5 text-xs text-rose-400">
                    {newRequestError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleAddNewRequest}
                  className="mt-3 inline-flex items-center rounded-xl border border-pink-500/50 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white transition hover:bg-pink-500/25"
                >
                  {t.flagRequestBtn}
                </button>
              </section>

              <section className="rounded-2xl border border-white/12 bg-white/[0.045] p-4 backdrop-blur-xl sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    {t.flaggedChangesTitle}
                  </h2>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                    {flaggedChanges.length}
                  </span>
                </div>
                {flaggedChanges.length === 0 ? (
                  <EmptyState
                    title="No flagged changes"
                    description="New client requests logged here will appear in this list."
                  />
                ) : (
                  <ul className="space-y-2.5">
                    {flaggedChanges.map((change) => (
                      <li
                        key={change.id}
                        className="rounded-xl border border-white/10 bg-black/35 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              change.afterFreeze
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {change.afterFreeze ? 'Scope change' : 'New request'}
                          </span>
                          <div className="flex items-center gap-2">
                            {change.afterFreeze && (
                              <button
                                type="button"
                                onClick={() => handleCopyPhase2Reply(change)}
                                className="rounded-md border border-pink-500/40 bg-pink-500/15 px-2 py-0.5 text-[11px] font-semibold text-pink-200 hover:bg-pink-500/25"
                              >
                                {copiedReplyId === change.id
                                  ? 'Reply copied!'
                                  : 'Copy Phase 2 reply'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleAcknowledgeChange(change.id)}
                              className="text-xs font-semibold text-slate-300 hover:text-white"
                            >
                              {change.acknowledged ? 'Reopen' : 'Acknowledge'}
                            </button>
                          </div>
                        </div>
                        <p
                          className={`mt-2 text-sm ${
                            change.acknowledged
                              ? 'text-slate-500 line-through'
                              : 'text-slate-200'
                          }`}
                        >
                          {change.text}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <section className="rounded-2xl border border-white/12 bg-white/[0.045] p-4 backdrop-blur-xl sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    {t.taskChecklist}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {t.taskChecklistSub}
                  </p>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                  {progress.done}/{progress.total} done
                </span>
              </div>

              {session.tasks.length === 0 ? (
                <EmptyState
                  title="No tasks yet"
                  description="Tasks generated from confirmed requirements will appear here."
                />
              ) : (
                <ul className="divide-y divide-white/10">
                  {session.tasks.map((task) => {
                    const isDone = task.state === 'done';
                    return (
                      <li
                        key={task.id}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <label className="flex cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={() => toggleTaskDone(task.id)}
                            className="mt-0.5 h-4 w-4 rounded border-white/25 bg-black/40 text-pink-500 focus:ring-pink-500"
                          />
                          <span
                            className={`text-sm ${
                              isDone ? 'text-slate-500 line-through' : 'text-slate-200'
                            }`}
                          >
                            {task.title}
                          </span>
                        </label>
                        <div className="flex items-center gap-2 pl-7 sm:pl-0">
                          <select
                            aria-label={`Priority for ${task.title}`}
                            value={taskPriorities[task.id] ?? 'Medium'}
                            onChange={(e) =>
                              setTaskPriorities((prev) => ({
                                ...prev,
                                [task.id]: e.target.value as 'High' | 'Medium' | 'Low',
                              }))
                            }
                            className="rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-xs font-medium text-pink-200 focus:border-pink-400 focus:outline-none"
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.state}
                            onChange={(e) =>
                              setTaskState(task.id, e.target.value as Task['state'])
                            }
                            className="rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-xs font-medium text-slate-200 focus:border-pink-400 focus:outline-none"
                          >
                            <option value="todo">To do</option>
                            <option value="doing">In progress</option>
                            <option value="done">Done</option>
                          </select>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-white/12 bg-white/[0.045] p-4 backdrop-blur-xl sm:p-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-white">
                  {t.mindMap}
                </h2>
                <p className="text-xs text-slate-400">
                  {t.mindMapSub}
                </p>
              </div>
              <RequirementsMindMap
                requirements={session.requirements}
                onJumpToQuote={(req) => setSelectedReqId(req.id)}
              />
            </section>
          </>
        )}
      </main>

      <ClientDoubtBot session={session} token={token} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="glass-card fixed right-5 bottom-5 z-50 rounded-xl border-pink-500/40 px-4 py-2.5 text-xs font-semibold text-white"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
