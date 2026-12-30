import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Link, useParams } from 'react-router-dom';
import type { Requirement, Session, Status, Task } from '../../shared/types.ts';
import { RequirementsMindMap } from '../components/RequirementsMindMap.tsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StatePanel.tsx';
import { CategoryTag, StatusBadge } from '../components/StatusBadge.tsx';
import { auth, signInWithGoogle, signOutUser } from '../lib/firebase.ts';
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
    accent: 'border-t-emerald-500',
    emptyText: 'No confirmed requirements yet.',
  },
  {
    status: 'UNCLEAR',
    title: 'Unclear',
    accent: 'border-t-amber-500',
    emptyText: 'No unclear items remaining.',
  },
  {
    status: 'MISSING',
    title: 'Missing',
    accent: 'border-t-rose-500',
    emptyText: 'No missing requirements.',
  },
];

function renderHighlightedText(text: string, quote: string | null) {
  if (!quote) return text;
  const lowerText = text.toLowerCase();
  const lowerQuote = quote.toLowerCase();
  const matchIndex = lowerText.indexOf(lowerQuote);
  if (matchIndex === -1) return text;

  const before = text.slice(0, matchIndex);
  const match = text.slice(matchIndex, matchIndex + quote.length);
  const after = text.slice(matchIndex + quote.length);

  return (
    <>
      {before}
      <mark className="rounded bg-amber-200/90 px-1 py-0.5 font-medium text-slate-900">
        {match}
      </mark>
      {after}
    </>
  );
}

export default function Workspace() {
  const { token } = useParams();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editStatus, setEditStatus] = useState<Status>('CONFIRMED');
  const [editError, setEditError] = useState<string | null>(null);

  const [frozen, setFrozen] = useState(false);
  const [newRequestText, setNewRequestText] = useState('');
  const [newRequestError, setNewRequestError] = useState<string | null>(null);
  const [flaggedChanges, setFlaggedChanges] = useState<FlaggedChange[]>([]);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      if (!token) {
        setError('Missing workspace token. Please return home and try again.');
        setLoading(false);
        return;
      }
      setSession(cloneSampleSession());
      setLoading(false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [token, user]);

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Sign-in failed. Please try again.');
    }
  }

  const selectedRequirement = useMemo(
    () => session?.requirements.find((r) => r.id === selectedReqId) ?? null,
    [session, selectedReqId],
  );

  const progress = useMemo(() => {
    if (!session || session.tasks.length === 0) return { done: 0, total: 0, percent: 0 };
    const done = session.tasks.filter((t) => t.state === 'done').length;
    const total = session.tasks.length;
    return { done, total, percent: Math.round((done / total) * 100) };
  }, [session]);

  function startEdit(req: Requirement) {
    if (frozen) return;
    setEditingId(req.id);
    setEditValue(req.value);
    setEditStatus(req.status);
    setEditError(null);
  }

  function saveEdit(reqId: string) {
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

  function setTaskState(taskId: string, state: Task['state']) {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.map((task) =>
          task.id === taskId ? { ...task, state } : task,
        ),
      };
    });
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
    const confirmed = session.requirements.filter((r) => r.status === 'CONFIRMED');
    const unclear = session.requirements.filter((r) => r.status === 'UNCLEAR');
    const missing = session.requirements.filter((r) => r.status === 'MISSING');

    const lines = [
      `BriefReady Update — ${progress.percent}% tasks done (${progress.done}/${progress.total})`,
      '',
      `Confirmed (${confirmed.length}):`,
      ...confirmed.map((r) => `- ${r.value}`),
      '',
      `Unclear (${unclear.length}):`,
      ...unclear.map((r) => `- ${r.value}`),
      '',
      `Missing (${missing.length}):`,
      ...missing.map((r) => `- ${r.value}`),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleRetry() {
    setError(null);
    setLoading(true);
    window.setTimeout(() => {
      setSession(cloneSampleSession());
      setLoading(false);
    }, 300);
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-8">
        <LoadingState label="Checking authentication…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 p-8">
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h1 className="text-xl font-semibold text-slate-900">Workspace</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with your Google account to access this workspace.
          </p>
          <button
            type="button"
            onClick={handleSignIn}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Sign in with Google
          </button>
          {authError && <p className="mt-3 text-sm text-rose-600">{authError}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-sm font-medium text-slate-600 transition hover:text-slate-900"
            >
              ← BriefReady
            </Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-base font-semibold text-slate-900">Workspace</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden text-xs font-medium text-slate-500 sm:inline">
              {user.displayName ?? user.email}
            </span>
            <button
              type="button"
              onClick={signOutUser}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Sign out
            </button>
            <button
              type="button"
              onClick={() => {
                setFrozen((prev) => !prev);
                setEditingId(null);
              }}
              disabled={!session}
              className={`inline-flex items-center rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                frozen
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {frozen ? 'Unfreeze brief' : 'Freeze brief'}
            </button>
            <button
              type="button"
              onClick={handleCopyUpdate}
              disabled={!session}
              className="inline-flex items-center rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {copied ? 'Update copied!' : 'Copy update'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {loading && <LoadingState label="Loading workspace…" />}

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
            description="Start a new project to create a workspace."
          />
        )}

        {!loading && !error && session && (
          <>
            {frozen && (
              <div
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                <span className="font-semibold">Brief is frozen.</span> Editing
                existing requirements is locked. Any new client requests added
                below will be flagged as scope changes.
              </div>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Project progress
                  </h2>
                  <p className="text-xs text-slate-500">
                    {progress.done} of {progress.total} tasks completed
                  </p>
                </div>
                <span className="text-sm font-bold text-blue-700">
                  {progress.percent}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
              >
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-12">
              <aside className="lg:col-span-4">
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Original message
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Click a requirement to highlight its exact quote here.
                  </p>

                  {selectedRequirement && !selectedRequirement.exactQuote && (
                    <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
                      Selected requirement has no exact quote in the source
                      message.
                    </p>
                  )}

                  {session.messages.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="No messages yet"
                        description="Client messages will appear here once submitted."
                      />
                    </div>
                  ) : (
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
                            className={`rounded-lg border p-3.5 text-sm leading-relaxed text-slate-700 transition ${
                              quoteToHighlight
                                ? 'border-amber-300 bg-amber-50/40'
                                : 'border-slate-200 bg-slate-50'
                            }`}
                          >
                            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                              {msg.from === 'client' ? 'Client' : 'Freelancer'}
                            </p>
                            <p>
                              {renderHighlightedText(msg.text, quoteToHighlight)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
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
                        className={`rounded-xl border border-t-4 border-slate-200 bg-white p-3.5 shadow-xs ${col.accent}`}
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-slate-900">
                            {col.title}
                          </h2>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                            {items.length}
                          </span>
                        </div>

                        {items.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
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
                                  className={`cursor-pointer rounded-lg border p-3 transition ${
                                    isSelected
                                      ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/20'
                                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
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
                                        className="text-xs font-semibold text-blue-600 transition hover:text-blue-800"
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
                                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                                      />
                                      <select
                                        value={editStatus}
                                        onChange={(e) =>
                                          setEditStatus(e.target.value as Status)
                                        }
                                        aria-label="Requirement status"
                                        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                                      >
                                        <option value="CONFIRMED">Confirmed</option>
                                        <option value="UNCLEAR">Unclear</option>
                                        <option value="MISSING">Missing</option>
                                      </select>
                                      {editError && (
                                        <p className="text-xs text-rose-600">
                                          {editError}
                                        </p>
                                      )}
                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          onClick={() => saveEdit(req.id)}
                                          className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                                        >
                                          Save
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingId(null);
                                            setEditError(null);
                                          }}
                                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      <p className="mt-2 text-xs leading-relaxed text-slate-800">
                                        {req.value}
                                      </p>
                                      {req.exactQuote && (
                                        <p className="mt-2 border-l-2 border-slate-300 pl-2 text-[11px] italic text-slate-500">
                                          &ldquo;{req.exactQuote}&rdquo;
                                        </p>
                                      )}
                                      <div className="mt-2 flex items-center justify-between gap-2">
                                        <StatusBadge status={req.status} />
                                        {isSelected && (
                                          <span className="text-[11px] font-medium text-blue-700">
                                            Highlighted
                                          </span>
                                        )}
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
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                <h2 className="text-sm font-semibold text-slate-900">
                  New request
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Log a new client message. If the brief is frozen, it will be
                  flagged as a scope change.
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
                  className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                {newRequestError && (
                  <p role="alert" className="mt-1.5 text-xs text-rose-600">
                    {newRequestError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleAddNewRequest}
                  className="mt-3 inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  Flag request
                </button>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Flagged changes
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                    {flaggedChanges.length}
                  </span>
                </div>
                {flaggedChanges.length === 0 ? (
                  <EmptyState
                    title="No flagged changes"
                    description="New client requests added on this workspace will appear here."
                  />
                ) : (
                  <ul className="space-y-2.5">
                    {flaggedChanges.map((change) => (
                      <li
                        key={change.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              change.afterFreeze
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {change.afterFreeze ? 'Scope change' : 'New request'}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleAcknowledgeChange(change.id)}
                            className="text-xs font-semibold text-slate-700 transition hover:text-slate-900"
                          >
                            {change.acknowledged ? 'Reopen' : 'Acknowledge'}
                          </button>
                        </div>
                        <p
                          className={`mt-2 text-sm ${
                            change.acknowledged
                              ? 'text-slate-400 line-through'
                              : 'text-slate-800'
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

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Task checklist
                  </h2>
                  <p className="text-xs text-slate-500">
                    Check off tasks as work moves forward to update the progress bar.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {progress.done}/{progress.total} done
                </span>
              </div>

              {session.tasks.length === 0 ? (
                <EmptyState
                  title="No tasks yet"
                  description="Tasks generated from confirmed requirements will appear here."
                />
              ) : (
                <ul className="divide-y divide-slate-100">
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
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span
                            className={`text-sm ${
                              isDone ? 'text-slate-400 line-through' : 'text-slate-800'
                            }`}
                          >
                            {task.title}
                          </span>
                        </label>
                        <div className="pl-7 sm:pl-0">
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.state}
                            onChange={(e) =>
                              setTaskState(task.id, e.target.value as Task['state'])
                            }
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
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

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Verified requirements mind map
                </h2>
                <p className="text-xs text-slate-500">
                  Automatically built from confirmed requirements, grouped by
                  category.
                </p>
              </div>
              <RequirementsMindMap requirements={session.requirements} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
