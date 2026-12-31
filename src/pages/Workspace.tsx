import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  GetSessionResponse,
  TaskResponse,
  UpdateRequirementResponse,
} from '../../shared/api.ts';
import type { Requirement, Session, Status, Task } from '../../shared/types.ts';
import { ClientDoubtBot } from '../components/ClientDoubtBot.tsx';
import { RequirementsMindMap } from '../components/RequirementsMindMap.tsx';
import { Starfield } from '../components/Starfield.tsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StatePanel.tsx';
import { CategoryTag, StatusBadge } from '../components/StatusBadge.tsx';
import { apiFetch } from '../lib/api.ts';
import {
  TRANSLATIONS,
} from '../lib/i18n.ts';
import { draftUpdate, progress as calcProgress } from '../lib/update.ts';
import { cloneSampleSession } from '../mocks/sampleSession.ts';

type CommandSection =
  | 'overview'
  | 'requirements'
  | 'mindmap'
  | 'tasks'
  | 'changes';

interface FlaggedChange {
  id: string;
  text: string;
  afterFreeze: boolean;
  acknowledged: boolean;
}

const COLUMN_CONFIG: Array<{
  status: Extract<Status, 'CONFIRMED' | 'UNCLEAR' | 'MISSING'>;
  title: string;
  topBorder: string;
  emptyText: string;
}> = [
  {
    status: 'CONFIRMED',
    title: 'Confirmed',
    topBorder: 'border-t-[#d4a373]',
    emptyText: 'No confirmed requirements yet.',
  },
  {
    status: 'UNCLEAR',
    title: 'Unclear',
    topBorder: 'border-t-amber-400',
    emptyText: 'No unclear items remaining.',
  },
  {
    status: 'MISSING',
    title: 'Missing',
    topBorder: 'border-t-rose-400',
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
      <mark className="rounded bg-[#d4a373]/20 px-1 py-0.5 font-medium text-[#d4a373] ring-1 ring-[#d4a373]/40">
        {text.slice(matchIndex, matchIndex + quote.length)}
      </mark>
      {text.slice(matchIndex + quote.length)}
    </>
  );
}

function CircularGauge({ percent, label }: { percent: number; label: string }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const offset = c - (percent / 100) * c;
  return (
    <div className="relative flex h-24 w-24 items-center justify-center">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="url(#gaugeGrad)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
        <defs>
          <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#81b29a" />
            <stop offset="100%" stopColor="#d4a373" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute text-center">
        <p className="font-display text-lg font-bold tabular-nums text-[#f2efe9]">{percent}%</p>
        <p className="text-[9px] uppercase tracking-wider text-[#a8a298]">{label}</p>
      </div>
    </div>
  );
}

export default function Workspace() {
  const { token } = useParams();
  const [section, setSection] = useState<CommandSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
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
  const [availability, setAvailability] = useState<'Available' | 'Busy' | 'Unavailable'>('Available');

  const [newRequestText, setNewRequestText] = useState('');
  const [newRequestError, setNewRequestError] = useState<string | null>(null);
  const [showQuoteHint, setShowQuoteHint] = useState(true);
  const [flaggedChanges, setFlaggedChanges] = useState<FlaggedChange[]>([]);

  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedReplyId, setCopiedReplyId] = useState<string | null>(null);
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [taskPriorities, setTaskPriorities] = useState<Record<string, 'High' | 'Medium' | 'Low'>>({
    'task-1': 'High',
    'task-2': 'Medium',
    'task-3': 'High',
    'task-4': 'High',
    'task-5': 'Medium',
    'task-6': 'Low',
  });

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

  // 5-second auto-refresh without wiping active edits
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

  const stats = useMemo(() => {
    const reqs = session?.requirements ?? [];
    const confirmed = reqs.filter((r) => r.status === 'CONFIRMED').length;
    const unclear = reqs.filter((r) => r.status === 'UNCLEAR').length;
    const missing = reqs.filter((r) => r.status === 'MISSING').length;
    const totalReqs = reqs.length;
    const clarityScore = totalReqs > 0 ? Math.round((confirmed / totalReqs) * 100) : 0;

    const tasks = session?.tasks ?? [];
    const done = tasks.filter((t) => t.state === 'done').length;
    const doing = tasks.filter((t) => t.state === 'doing').length;
    const totalTasks = tasks.length;
    const taskPercent = totalTasks > 0 ? Math.round(calcProgress(tasks)) : 0;

    return { confirmed, unclear, missing, totalReqs, clarityScore, done, doing, totalTasks, taskPercent };
  }, [session]);

  const filteredRequirements = useMemo(() => {
    const reqs = session?.requirements ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return reqs;
    return reqs.filter(
      (r) => r.value.toLowerCase().includes(q) || r.category.toLowerCase().includes(q),
    );
  }, [session, searchQuery]);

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
          req.id === reqId ? { ...req, value: cleaned, status: editStatus } : req,
        ),
      };
    });
    setEditingId(null);
    setEditError(null);
    showToast('Requirement updated');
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
        tasks: prev.tasks.map((task) =>
          task.id === taskId
            ? { ...task, state: task.state === 'done' ? 'todo' : 'done' }
            : task,
        ),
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
    showToast('Task status updated');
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
        messages: [...prev.messages, { id: `msg-${id}`, from: 'client', text: cleaned }],
      };
    });
    setNewRequestText('');
    showToast(frozen ? 'Scope change flagged' : 'New request logged');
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
      showToast('Phase 2 reply copied');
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
      showToast('Question copied');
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
      `# BriefReady Project Brief (${frozen ? `Frozen v1${frozenAt ? ` · ${frozenAt}` : ''}` : 'Draft'})`,
      '',
      `Clarity Score: ${stats.clarityScore}% | Tasks: ${stats.done}/${stats.totalTasks} (${stats.taskPercent}%)`,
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
    showToast('Exported briefready-brief.md');
  }

  const t = TRANSLATIONS.en;

  const navItems: Array<{ id: CommandSection; label: string; count?: number }> = [
    { id: 'overview', label: 'Home' },
    { id: 'requirements', label: 'Project Brief', count: stats.totalReqs },
    { id: 'tasks', label: 'Tasks', count: stats.totalTasks },
    { id: 'mindmap', label: 'Mind Map' },
    { id: 'changes', label: 'New Requests', count: flaggedChanges.length },
  ];

  return (
    <div className="relative min-h-screen text-[#f2efe9] lg:flex">
      <Starfield />

      {/* Freelancer Command Centre Sidebar */}
      <aside className="relative z-20 hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#121513]/90 backdrop-blur-xl lg:flex">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-5 py-4">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#81b29a] to-[#d4a373] font-display text-sm font-bold text-[#0c0e0d]">
            B
          </span>
          <div>
            <p className="font-display text-sm font-bold text-[#f2efe9]">BriefReady</p>
            <p className="text-[10px] uppercase tracking-wider text-[#a8a298]">
              Freelancer Command
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'border border-[#d4a373]/35 bg-[#81b29a]/25 text-white shadow-[0_0_20px_rgba(120,40,200,0.2)]'
                    : 'text-[#a8a298] hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-[#d4a373]' : 'bg-white/20'
                    }`}
                  />
                  {item.label}
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#f2efe9]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Availability Widget inside Sidebar */}
        <div className="mx-3 mb-3 rounded-xl border border-white/10 bg-[#161a18]/90 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7c776e]">
            Availability Status
          </p>
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value as typeof availability)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0c0e0d] px-2.5 py-1.5 text-xs font-medium text-[#d4a373] focus:border-[#d4a373]/60 focus:outline-none"
          >
            <option value="Available">● Available for work</option>
            <option value="Busy">● Busy</option>
            <option value="Unavailable">● Unavailable</option>
          </select>
        </div>

        <div className="border-t border-white/10 p-4">
          <Link to="/" className="text-xs font-medium text-[#a8a298] transition hover:text-[#d4a373]">
            ← Back to Home
          </Link>
        </div>
      </aside>

      {/* Main Command Centre Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0c0e0d]/80 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Link to="/" className="text-xs text-[#a8a298] hover:text-white lg:hidden">
                ← Home
              </Link>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search requirements, categories…"
                className="w-full max-w-xs rounded-xl border border-white/10 bg-[#161a18]/90 px-3.5 py-2 text-xs text-[#f2efe9] placeholder:text-[#7c776e] focus:border-[#d4a373]/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyClientLink}
                disabled={!session}
                className="btn-glass rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {copiedLink ? t.linkCopied : t.copyClientLink}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={!session}
                className="btn-glass rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                Print / PDF
              </button>
              <button
                type="button"
                onClick={handleExportMarkdown}
                disabled={!session}
                className="btn-glass rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                Export .md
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
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  frozen
                    ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                    : 'btn-glass'
                }`}
              >
                {frozen ? t.unfreezeBrief : t.freezeBrief}
              </button>
              <button
                type="button"
                onClick={handleCopyUpdate}
                disabled={!session}
                className="btn-premium rounded-xl px-3.5 py-2 text-xs disabled:opacity-50"
              >
                {copied ? t.updateCopied : t.copyUpdate}
              </button>
            </div>
          </div>

          {/* Mobile Section Tabs */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 px-3 py-2 lg:hidden">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
                  section === item.id
                    ? 'bg-[#81b29a]/30 text-[#d4a373] ring-1 ring-[#d4a373]/40'
                    : 'text-[#a8a298]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
          {loading && <LoadingState label="Loading Freelancer Command Centre…" />}
          {!loading && error && (
            <ErrorState
              title="Could not load workspace"
              description={error}
              onAction={() => {
                setError(null);
                setSession(cloneSampleSession());
              }}
            />
          )}

          {!loading && !error && session && (
            <>
              {frozen && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-amber-400/10 px-4 py-3 text-sm text-amber-200 backdrop-blur-md"
                >
                  <div>
                    <span className="font-semibold">Brief v1 Scope Receipt</span>
                    {frozenAt && (
                      <span className="ml-2 text-xs text-amber-300/80">
                        Frozen {frozenAt} · Clarity {stats.clarityScore}%
                      </span>
                    )}
                    <p className="mt-0.5 text-xs text-amber-100/80">{t.frozenBanner}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const receipt = `BriefReady Scope Receipt (Frozen ${frozenAt ?? 'now'})\nClarity: ${stats.clarityScore}%\nConfirmed: ${stats.confirmed} items`;
                      void navigator.clipboard.writeText(receipt);
                      showToast('Scope receipt copied');
                    }}
                    className="btn-glass rounded-lg px-3 py-1.5 text-xs font-semibold text-amber-200"
                  >
                    Copy Receipt
                  </button>
                </div>
              )}

          {/* Simplified 4-step helper + 3 clear numbers */}
              {section === 'overview' && (
                <div className="space-y-6">
                  <div className="glass-panel-premium rounded-2xl p-5">
                    <h1 className="font-display text-lg font-bold text-[#d4a373]">
                      Start here — 3 simple steps
                    </h1>
                    <p className="mt-1 text-sm text-[#a8a298]">
                      1. Share the client link &nbsp;→&nbsp; 2. Check Confirmed, Unclear &amp; Missing &nbsp;→&nbsp; 3. Complete tasks and copy updates.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a8a298]">
                        Brief Clarity Score
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#d4a373]">
                        {stats.clarityScore}%
                      </p>
                      <p className="mt-1 text-xs text-[#7c776e]">
                        {stats.confirmed} of {stats.totalReqs} requirements confirmed
                      </p>
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a8a298]">
                        Task Progress
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#f2efe9]">
                        {stats.taskPercent}%
                      </p>
                      <p className="mt-1 text-xs text-[#7c776e]">
                        {stats.done} done · {stats.doing} in progress
                      </p>
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a8a298]">
                        Pending Clarifications
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-amber-300">
                        {stats.unclear + stats.missing}
                      </p>
                      <p className="mt-1 text-xs text-[#7c776e]">
                        {stats.unclear} unclear · {stats.missing} missing
                      </p>
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a8a298]">
                        Scope Changes Flagged
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#81b29a]">
                        {flaggedChanges.length}
                      </p>
                      <p className="mt-1 text-xs text-[#7c776e]">
                        {frozen ? 'Brief v1 locked' : 'Brief open for edits'}
                      </p>
                    </div>
                  </div>

                  {/* Overview Widgets */}
                  <div className="grid gap-5 lg:grid-cols-3">
                    <div className="glass-panel-premium flex items-center justify-between rounded-2xl p-5">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#a8a298]">
                          Project Understanding
                        </p>
                        <p className="mt-1 font-display text-base font-bold text-[#f2efe9]">
                          BriefReady MindMap
                        </p>
                        <p className="mt-1 text-xs text-[#a8a298]">
                          {stats.confirmed} confirmed · {stats.unclear + stats.missing} pending
                        </p>
                        <button
                          type="button"
                          onClick={() => setSection('mindmap')}
                          className="btn-premium mt-3 rounded-lg px-3 py-1.5 text-xs"
                        >
                          Open MindMap
                        </button>
                      </div>
                      <CircularGauge percent={stats.clarityScore} label="Clarity" />
                    </div>

                    <div className="glass-card flex items-center justify-between rounded-2xl p-5">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#a8a298]">
                          Deliverables Status
                        </p>
                        <p className="mt-1 font-display text-base font-bold text-[#f2efe9]">
                          {stats.done} / {stats.totalTasks} Complete
                        </p>
                        <p className="mt-1 text-xs text-[#7c776e]">
                          Updated live with every checkbox
                        </p>
                        <button
                          type="button"
                          onClick={() => setSection('tasks')}
                          className="btn-glass mt-3 rounded-lg px-3 py-1.5 text-xs font-semibold"
                        >
                          View Checklist
                        </button>
                      </div>
                      <CircularGauge percent={stats.taskPercent} label="Done" />
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#a8a298]">
                        Quick Actions
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSection('requirements')}
                          className="btn-glass rounded-xl px-3 py-2 text-xs font-medium"
                        >
                          Edit Brief
                        </button>
                        <button
                          type="button"
                          onClick={() => setSection('mindmap')}
                          className="btn-glass rounded-xl px-3 py-2 text-xs font-medium"
                        >
                          MindMap
                        </button>
                        <button
                          type="button"
                          onClick={() => setSection('changes')}
                          className="btn-glass rounded-xl px-3 py-2 text-xs font-medium"
                        >
                          Flag Change
                        </button>
                        <button
                          type="button"
                          onClick={handleExportMarkdown}
                          className="btn-violet rounded-xl px-3 py-2 text-xs font-medium"
                        >
                          Export .md
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Requirements & Source Message Section */}
              {(section === 'overview' || section === 'requirements') && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <aside className="lg:col-span-4">
                    <section className="glass-card rounded-2xl p-4 sm:p-5">
                      <h2 className="font-display text-sm font-semibold text-[#f2efe9]">
                        {t.originalMessage}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#7c776e]">{t.originalMessageSub}</p>
                      <div className="mt-4 space-y-3">
                        {session.messages.map((msg) => {
                          const quoteToHighlight =
                            selectedRequirement && selectedRequirement.sourceMessageId === msg.id
                              ? selectedRequirement.exactQuote
                              : null;
                          return (
                            <div
                              key={msg.id}
                              className={`rounded-xl border p-3.5 text-sm leading-relaxed transition ${
                                quoteToHighlight
                                  ? 'border-[#d4a373]/50 bg-[#d4a373]/10 text-white'
                                  : 'border-white/10 bg-[#0c0e0d]/60 text-[#a8a298]'
                              }`}
                            >
                              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#7c776e]">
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
                    {showQuoteHint && (
                      <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#d4a373]/30 bg-[#d4a373]/10 px-3.5 py-2 text-xs text-[#d4a373]">
                        <span>
                          Tip: Click any requirement card below to highlight its exact quote in the client message.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowQuoteHint(false)}
                          aria-label="Dismiss tip"
                          className="rounded px-1.5 py-0.5 hover:bg-white/10"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                    <div className="grid gap-4 md:grid-cols-3">
                      {COLUMN_CONFIG.map((col) => {
                        const items = filteredRequirements.filter((req) =>
                          col.status === 'UNCLEAR'
                            ? req.status === 'UNCLEAR' ||
                              req.status === 'CLARIFIED_PENDING_REVIEW' ||
                              req.status === 'UNVERIFIED'
                            : req.status === col.status,
                        );
                        return (
                          <div
                            key={col.status}
                            className={`glass-card rounded-2xl border-t-2 p-3.5 ${col.topBorder}`}
                          >
                            <div className="mb-3 flex items-center justify-between">
                              <h2 className="font-display text-sm font-semibold text-[#f2efe9]">
                                {col.title}
                              </h2>
                              <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-[#f2efe9]">
                                {items.length}
                              </span>
                            </div>
                            {items.length === 0 ? (
                              <p className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-xs text-[#7c776e]">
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
                                        if (!isEditing) setSelectedReqId(isSelected ? null : req.id);
                                      }}
                                      className={`cursor-pointer rounded-xl border p-3 transition ${
                                        isSelected
                                          ? 'border-[#d4a373]/60 bg-[#d4a373]/10 ring-1 ring-[#d4a373]/30'
                                          : 'border-white/10 bg-[#0c0e0d]/60 hover:border-white/25'
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <CategoryTag category={req.category} />
                                          {(req.status === 'CLARIFIED_PENDING_REVIEW' ||
                                            req.aiFallback) && (
                                            <StatusBadge status={req.status} />
                                          )}
                                        </div>
                                        {!isEditing && !frozen && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              startEdit(req);
                                            }}
                                            className="text-xs font-semibold text-[#d4a373] hover:underline"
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
                                            className="w-full rounded-lg border border-white/15 bg-[#121513] px-2.5 py-1.5 text-xs text-white focus:border-[#d4a373]/60 focus:outline-none"
                                          />
                                          <select
                                            value={editStatus}
                                            onChange={(e) => setEditStatus(e.target.value as Status)}
                                            className="w-full rounded-lg border border-white/15 bg-[#121513] px-2 py-1.5 text-xs text-white focus:border-[#d4a373]/60 focus:outline-none"
                                          >
                                            <option value="CONFIRMED">Confirmed</option>
                                            <option value="CLARIFIED_PENDING_REVIEW">
                                              Clarified – needs review
                                            </option>
                                            <option value="UNCLEAR">Unclear</option>
                                            <option value="MISSING">Missing</option>
                                          </select>
                                          {editError && <p className="text-xs text-rose-400">{editError}</p>}
                                          <div className="flex gap-2">
                                            <button
                                              type="button"
                                              onClick={() => void saveEdit(req.id)}
                                              className="btn-premium rounded-md px-2.5 py-1 text-xs"
                                            >
                                              Save
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingId(null);
                                                setEditError(null);
                                              }}
                                              className="btn-glass rounded-md px-2.5 py-1 text-xs"
                                            >
                                              Cancel
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <>
                                          <p className="mt-2 text-xs leading-relaxed text-[#f2efe9]">
                                            {req.value}
                                          </p>
                                          {req.contradictions && req.contradictions.length >= 2 ? (
                                            <div className="mt-2.5 rounded-lg border border-[#d4a373]/40 bg-[#d4a373]/10 p-2">
                                              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#d4a373]">
                                                Contradiction — both quotes kept
                                              </p>
                                              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                                {req.contradictions.map((entry, idx) => (
                                                  <div
                                                    key={`${entry.messageId}-${idx}`}
                                                    className="rounded-md border border-white/10 bg-[#0c0e0d]/80 p-2"
                                                  >
                                                    <p className="font-mono text-[10px] text-[#d4a373]">
                                                      msg: {entry.messageId}
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] italic text-[#f2efe9]">
                                                      &ldquo;{entry.exactQuote}&rdquo;
                                                    </p>
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                          ) : req.exactQuote ? (
                                            <p className="mt-2 border-l-2 border-[#81b29a]/50 pl-2 text-[11px] italic text-[#a8a298]">
                                              &ldquo;{req.exactQuote}&rdquo;
                                            </p>
                                          ) : null}
                                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                            <StatusBadge status={req.status} />
                                            {req.clarificationQuestion && req.status !== 'CONFIRMED' && (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  void handleCopyQuestion(req);
                                                }}
                                                className="rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-[#d4a373] hover:bg-[#d4a373]/15"
                                              >
                                                {copiedQuestionId === req.id ? 'Copied!' : 'Copy Q'}
                                              </button>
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
              )}

              {/* MindMap Section */}
              {section === 'mindmap' && (
                <section className="glass-card rounded-2xl p-4 sm:p-5">
                  <div className="mb-3">
                    <h2 className="font-display text-base font-semibold text-[#f2efe9]">
                      {t.mindMap}
                    </h2>
                    <p className="text-xs text-[#a8a298]">{t.mindMapSub}</p>
                  </div>
                  <RequirementsMindMap
                    requirements={session.requirements}
                    onJumpToQuote={(req) => {
                      setSelectedReqId(req.id);
                      setSection('requirements');
                    }}
                  />
                </section>
              )}

              {/* Deliverables / Task Checklist Section */}
              {(section === 'overview' || section === 'tasks') && (
                <section className="glass-card rounded-2xl p-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-sm font-semibold text-[#f2efe9]">
                        {t.taskChecklist}
                      </h2>
                      <p className="text-xs text-[#7c776e]">{t.taskChecklistSub}</p>
                    </div>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#d4a373]">
                      {stats.done}/{stats.totalTasks} done ({stats.taskPercent}%)
                    </span>
                  </div>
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
                              className="mt-0.5 h-4 w-4 accent-[#d4a373]"
                            />
                            <span
                              className={`text-sm ${
                                isDone ? 'text-[#7c776e] line-through' : 'text-[#f2efe9]'
                              }`}
                            >
                              {task.title}
                            </span>
                          </label>
                          <div className="flex items-center gap-2 pl-7 sm:pl-0">
                            <select
                              value={taskPriorities[task.id] ?? 'Medium'}
                              onChange={(e) =>
                                setTaskPriorities((prev) => ({
                                  ...prev,
                                  [task.id]: e.target.value as 'High' | 'Medium' | 'Low',
                                }))
                              }
                              className="rounded-lg border border-white/10 bg-[#121513] px-2 py-1 text-xs font-medium text-[#81b29a] focus:border-[#d4a373]/60 focus:outline-none"
                            >
                              <option value="High">High</option>
                              <option value="Medium">Medium</option>
                              <option value="Low">Low</option>
                            </select>
                            <select
                              value={task.state}
                              onChange={(e) => void setTaskState(task.id, e.target.value as Task['state'])}
                              className="rounded-lg border border-white/10 bg-[#121513] px-2 py-1 text-xs font-medium text-[#f2efe9] focus:border-[#d4a373]/60 focus:outline-none"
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
                </section>
              )}

              {/* Scope Changes Section */}
              {section === 'changes' && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="glass-card rounded-2xl p-5">
                    <h2 className="font-display text-sm font-semibold text-[#f2efe9]">
                      {t.newRequestTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#7c776e]">{t.newRequestSub}</p>
                    <textarea
                      rows={3}
                      value={newRequestText}
                      onChange={(e) => {
                        setNewRequestText(e.target.value);
                        if (newRequestError) setNewRequestError(null);
                      }}
                      placeholder="e.g., Can we also add a wholesale inquiry form?"
                      className="mt-3 w-full rounded-xl border border-white/10 bg-[#0c0e0d]/80 px-3 py-2 text-sm text-[#f2efe9] placeholder:text-[#7c776e] focus:border-[#d4a373]/60 focus:outline-none"
                    />
                    {newRequestError && <p className="mt-1.5 text-xs text-rose-400">{newRequestError}</p>}
                    <button
                      type="button"
                      onClick={handleAddNewRequest}
                      className="btn-premium mt-3 rounded-xl px-4 py-2 text-xs"
                    >
                      {t.flagRequestBtn}
                    </button>
                  </section>

                  <section className="glass-card rounded-2xl p-5">
                    <h2 className="font-display mb-3 text-sm font-semibold text-[#f2efe9]">
                      {t.flaggedChangesTitle} ({flaggedChanges.length})
                    </h2>
                    {flaggedChanges.length === 0 ? (
                      <EmptyState
                        title="No flagged changes"
                        description="New client requests logged here will appear in this list."
                      />
                    ) : (
                      <ul className="space-y-2.5">
                        {flaggedChanges.map((change) => (
                          <li key={change.id} className="rounded-xl border border-white/10 bg-[#0c0e0d]/60 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                  change.afterFreeze
                                    ? 'bg-rose-400/15 text-rose-300'
                                    : 'bg-amber-400/15 text-amber-300'
                                }`}
                              >
                                {change.afterFreeze ? 'Scope change' : 'New request'}
                              </span>
                              <div className="flex items-center gap-2">
                                {change.afterFreeze && (
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyPhase2Reply(change)}
                                    className="rounded border border-[#81b29a]/40 bg-[#81b29a]/20 px-2 py-0.5 text-[11px] text-[#b8d8c8] hover:bg-[#81b29a]/35"
                                  >
                                    {copiedReplyId === change.id ? 'Copied!' : 'Copy Phase 2 reply'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFlaggedChanges((prev) =>
                                      prev.map((c) =>
                                        c.id === change.id
                                          ? { ...c, acknowledged: !c.acknowledged }
                                          : c,
                                      ),
                                    )
                                  }
                                  className="text-xs text-[#a8a298] hover:text-white"
                                >
                                  {change.acknowledged ? 'Reopen' : 'Acknowledge'}
                                </button>
                              </div>
                            </div>
                            <p className={`mt-2 text-sm ${change.acknowledged ? 'text-[#7c776e] line-through' : 'text-[#f2efe9]'}`}>
                              {change.text}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <ClientDoubtBot session={session} token={token} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="glass-panel-premium fixed right-5 bottom-5 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#d4a373]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
