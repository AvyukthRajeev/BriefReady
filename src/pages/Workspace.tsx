import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  GetSessionResponse,
  TaskResponse,
  UpdateRequirementResponse,
} from '../../shared/api.ts';
import type { Requirement, Session, Status, Task } from '../../shared/types.ts';
import { ClientDoubtBot } from '../components/ClientDoubtBot.tsx';
const RequirementsMindMap = lazy(() =>
  import('../components/RequirementsMindMap.tsx').then((m) => ({
    default: m.RequirementsMindMap,
  })),
);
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
  price?: string;
  timeline?: string;
  clientDecision?: 'accepted' | 'declined' | null;
  decisionAt?: string;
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
    topBorder: 'border-t-[#d4ff00]',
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
      <mark className="rounded bg-[#d4ff00]/20 px-1 py-0.5 font-medium text-[#d4ff00] ring-1 ring-[#d4ff00]/45">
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
            <stop offset="0%" stopColor="#3d0b63" />
            <stop offset="100%" stopColor="#d4ff00" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute text-center">
        <p className="font-display text-lg font-bold tabular-nums text-[#ffffff]">{percent}%</p>
        <p className="text-[9px] uppercase tracking-wider text-[#d4d0e0]">{label}</p>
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
  const [approverName, setApproverName] = useState('Client');
  const [approvalReceiptId, setApprovalReceiptId] = useState<string | null>(null);
  const [approvalError, setApprovalError] = useState<string | null>(null);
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
        if (!token.startsWith('demo-')) {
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
        if (token.startsWith('demo-')) {
          try {
            const saved = localStorage.getItem(`briefready_demo_ws_${token}`);
            if (saved) {
              setSession(JSON.parse(saved) as Session);
              setLoading(false);
              return;
            }
          } catch {
            // Ignore parse errors
          }
        }
        setSession(cloneSampleSession());
        setLoading(false);
      }
    }
    void initialLoad();
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (session && token?.startsWith('demo-')) {
      try {
        localStorage.setItem(`briefready_demo_ws_${token}`, JSON.stringify(session));
      } catch {
        // Ignore storage errors
      }
    }
  }, [session, token]);

  // Lightweight polling: check ?meta=1 every 5s (backing off to 15s after 2 min of no change),
  // pause when document.hidden, and fetch full session only when updatedAt/ETag changes.
  useEffect(() => {
    if (!token || token === 'demo-workspace') return;

    let timerId: number | null = null;
    let lastUpdatedAt: string | null = null;
    let lastEtag: string | null = null;
    let lastChangeAt = Date.now();
    let cancelled = false;

    const getDelayMs = () =>
      Date.now() - lastChangeAt >= 120_000 ? 15_000 : 5_000;

    const scheduleNext = () => {
      if (cancelled || document.hidden) return;
      timerId = window.setTimeout(runCheck, getDelayMs());
    };

    const runCheck = async () => {
      if (cancelled || document.hidden) return;
      if (editingId === null && newRequestText.trim().length === 0) {
        try {
          const metaRes = await apiFetch('/api/session?meta=1', {
            headers: {
              Authorization: `Bearer ${token}`,
              ...(lastEtag ? { 'If-None-Match': lastEtag } : {}),
            },
          });

          if (metaRes.status === 200) {
            const meta = (await metaRes.json()) as {
              updatedAt?: string;
              etag?: string;
            };
            const changed =
              (meta.updatedAt && meta.updatedAt !== lastUpdatedAt) ||
              (meta.etag && meta.etag !== lastEtag);

            if (changed) {
              const wasInitialized = lastUpdatedAt !== null || lastEtag !== null;
              lastUpdatedAt = meta.updatedAt ?? lastUpdatedAt;
              lastEtag = meta.etag ?? lastEtag;
              lastChangeAt = Date.now();

              if (wasInitialized) {
                const fullRes = await apiFetch('/api/session', {
                  headers: { Authorization: `Bearer ${token}` },
                });
                if (fullRes.ok) {
                  const data = (await fullRes.json()) as GetSessionResponse;
                  setSession(data.session);
                }
              }
            }
          }
        } catch {
          // Ignore transient polling errors
        }
      }
      scheduleNext();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (timerId !== null) {
          window.clearTimeout(timerId);
          timerId = null;
        }
      } else {
        void runCheck();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    scheduleNext();

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (timerId !== null) window.clearTimeout(timerId);
    };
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
    <div className="relative min-h-screen text-[#ffffff] lg:flex">
      <Starfield />

      {/* Freelancer Command Centre Sidebar */}
      <aside className="relative z-20 hidden w-64 shrink-0 flex-col border-r border-[#2e3b4e]/60 bg-[#120324]/95 backdrop-blur-xl lg:flex">
        <div className="flex items-center gap-2.5 border-b border-[#2e3b4e]/60 px-5 py-4">
          <img
            src="/logo.jpg"
            alt="BriefReady logo"
            className="h-8 w-8 rounded-xl object-cover ring-1 ring-[#3d0b63]"
          />
          <div>
            <p className="font-display text-sm font-bold text-[#f4f6f9]">BriefReady</p>
            <p className="text-[10px] uppercase tracking-wider text-[#8e9bae]">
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
                    ? 'border border-[#d4ff00]/45 bg-[#3d0b63] text-[#f4f6f9] shadow-[0_0_20px_rgba(61,11,99,0.4)]'
                    : 'text-[#8e9bae] hover:bg-[#1f083b] hover:text-[#f4f6f9]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-[#d4ff00]' : 'bg-[#2e3b4e]'
                    }`}
                  />
                  {item.label}
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="rounded-full bg-[#1f083b] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#f4f6f9]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Availability Widget inside Sidebar */}
        <div className="mx-3 mb-3 rounded-xl border border-[#2e3b4e] bg-[#1f083b] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8e9bae]">
            Availability Status
          </p>
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value as typeof availability)}
            className="mt-1.5 w-full rounded-lg border border-[#2e3b4e] bg-[#120324] px-2.5 py-1.5 text-xs font-medium text-[#d4ff00] focus:border-[#d4ff00]/65 focus:outline-none"
          >
            <option value="Available">● Available for work</option>
            <option value="Busy">● Busy</option>
            <option value="Unavailable">● Unavailable</option>
          </select>
        </div>

        <div className="border-t border-[#2e3b4e]/60 p-4">
          <Link to="/" className="text-xs font-medium text-[#8e9bae] transition hover:text-[#d4ff00]">
            ← Back to Home
          </Link>
        </div>
      </aside>

      {/* Main Command Centre Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 border-b border-[#2e3b4e]/60 bg-[#120324]/85 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Link to="/" className="text-xs text-[#8e9bae] hover:text-[#f4f6f9] lg:hidden">
                ← Home
              </Link>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search requirements, categories…"
                className="w-full max-w-xs rounded-xl border border-[#2e3b4e] bg-[#1f083b] px-3.5 py-2 text-xs text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00]/65 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {token?.startsWith('demo-') && (
                <button
                  type="button"
                  data-testid="reset-demo-data-btn"
                  onClick={() => {
                    try {
                      localStorage.removeItem(`briefready_demo_ws_${token}`);
                    } catch {
                      // Ignore
                    }
                    setSession(cloneSampleSession());
                    setFrozen(false);
                    setFrozenAt(null);
                    setApprovalReceiptId(null);
                    setFlaggedChanges([]);
                    showToast('Demo workspace reset');
                  }}
                  className="btn-glass rounded-xl px-3 py-2 text-xs font-semibold text-[#d4ff00]"
                >
                  Reset Demo Data
                </button>
              )}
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
                    ? 'bg-[#3d0b63] text-[#d4ff00] ring-1 ring-[#d4ff00]/45'
                    : 'text-[#d4d0e0]'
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
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={approverName}
                      onChange={(e) => setApproverName(e.target.value)}
                      placeholder="Approver name"
                      aria-label="Approver name"
                      data-testid="approver-name-input"
                      className="rounded-lg border border-[#2e3b4e] bg-[#120324] px-2.5 py-1.5 text-xs text-[#f4f6f9] focus:border-[#d4ff00] focus:outline-none"
                    />
                    <button
                      type="button"
                      data-testid="approve-brief-v1-btn"
                      onClick={async () => {
                        if (!session) return;
                        setApprovalError(null);
                        try {
                          const res = await fetch('/api/approve', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              token: token ?? 'demo-workspace',
                              approverName: approverName.trim() || 'Client',
                              requirements: session.requirements,
                            }),
                          });
                          const data = (await res.json()) as {
                            receipt?: { id: string; [key: string]: unknown };
                            error?: string;
                          };
                          if (!res.ok || !data.receipt) {
                            setApprovalError(data.error ?? 'Could not approve Brief v1.');
                            return;
                          }
                          try {
                            const existing = JSON.parse(
                              localStorage.getItem('briefready_receipts_v1') || '{}',
                            ) as Record<string, unknown>;
                            existing[data.receipt.id] = data.receipt;
                            localStorage.setItem(
                              'briefready_receipts_v1',
                              JSON.stringify(existing),
                            );
                          } catch {
                            // Ignore storage error
                          }
                          setApprovalReceiptId(data.receipt.id);
                          showToast('Tamper-evident Scope Receipt (SHA-256) created');
                        } catch {
                          setApprovalError('Network error while approving Brief v1.');
                        }
                      }}
                      className="btn-premium rounded-lg px-3 py-1.5 text-xs"
                    >
                      Approve Brief v1
                    </button>
                    {approvalReceiptId && (
                      <Link
                        to={`/verify/${approvalReceiptId}`}
                        data-testid="verify-receipt-link"
                        className="rounded-lg border border-[#d4ff00]/50 bg-[#1f083b] px-3 py-1.5 text-xs font-semibold text-[#d4ff00] hover:bg-[#3d0b63]"
                      >
                        Verify Receipt ↗
                      </Link>
                    )}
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
                  {approvalError && (
                    <p className="w-full text-xs text-rose-300">{approvalError}</p>
                  )}
                </div>
              )}

          {/* Simplified 4-step helper + 3 clear numbers */}
              {section === 'overview' && (
                <div className="space-y-6">
                  <div className="glass-panel-premium rounded-2xl p-5">
                    <h1 className="font-display text-lg font-bold text-[#d4ff00]">
                      Start here — 3 simple steps
                    </h1>
                    <p className="mt-1 text-sm text-[#d4d0e0]">
                      1. Share the client link &nbsp;→&nbsp; 2. Check Confirmed, Unclear &amp; Missing &nbsp;→&nbsp; 3. Complete tasks and copy updates.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#d4d0e0]">
                        Evidence Strength
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#d4ff00]">
                        {stats.clarityScore}%
                      </p>
                      <p className="mt-1 text-xs text-[#9e97b0]">
                        {stats.confirmed} of {stats.totalReqs} verified by client quote
                      </p>
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#d4d0e0]">
                        Task Progress
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#ffffff]">
                        {stats.taskPercent}%
                      </p>
                      <p className="mt-1 text-xs text-[#9e97b0]">
                        {stats.done} done · {stats.doing} in progress
                      </p>
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#d4d0e0]">
                        Pending Clarifications
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-amber-300">
                        {stats.unclear + stats.missing}
                      </p>
                      <p className="mt-1 text-xs text-[#9e97b0]">
                        {stats.unclear} unclear · {stats.missing} missing
                      </p>
                    </div>

                    <div className="glass-card rounded-2xl p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#d4d0e0]">
                        Scope Changes Flagged
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#f4f6f9]">
                        {flaggedChanges.length}
                      </p>
                      <p className="mt-1 text-xs text-[#9e97b0]">
                        {frozen ? 'Brief v1 locked' : 'Brief open for edits'}
                      </p>
                    </div>
                  </div>

                  {/* Overview Widgets */}
                  <div className="grid gap-5 lg:grid-cols-3">
                    <div className="glass-panel-premium flex items-center justify-between rounded-2xl p-5">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#d4d0e0]">
                          Project Understanding
                        </p>
                        <p className="mt-1 font-display text-base font-bold text-[#ffffff]">
                          BriefReady MindMap
                        </p>
                        <p className="mt-1 text-xs text-[#d4d0e0]">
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
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#d4d0e0]">
                          Deliverables Status
                        </p>
                        <p className="mt-1 font-display text-base font-bold text-[#ffffff]">
                          {stats.done} / {stats.totalTasks} Complete
                        </p>
                        <p className="mt-1 text-xs text-[#9e97b0]">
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
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#d4d0e0]">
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
                      <h2 className="font-display text-sm font-semibold text-[#ffffff]">
                        {t.originalMessage}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#9e97b0]">
                        {t.originalMessageSub} Quotes are shown in the original language.
                      </p>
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
                                  ? 'border-[#d4ff00]/55 bg-[#d4ff00]/10 text-[#f4f6f9]'
                                  : 'border-[#2e3b4e] bg-[#120324]/75 text-[#8e9bae]'
                              }`}
                            >
                              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#9e97b0]">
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
                      <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#d4ff00]/35 bg-[#d4ff00]/10 px-3.5 py-2 text-xs text-[#d4ff00]">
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
                          col.status === 'CONFIRMED'
                            ? req.status === 'CONFIRMED' || req.status === 'CLIENT_CONFIRMED'
                            : col.status === 'UNCLEAR'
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
                              <h2 className="font-display text-sm font-semibold text-[#ffffff]">
                                {col.title}
                              </h2>
                              <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-[#ffffff]">
                                {items.length}
                              </span>
                            </div>
                            {items.length === 0 ? (
                              <p className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-xs text-[#9e97b0]">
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
                                          ? 'border-[#d4ff00]/65 bg-[#d4ff00]/10 ring-1 ring-[#d4ff00]/35'
                                          : 'border-[#2e3b4e] bg-[#120324]/75 hover:border-[#3d0b63]'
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
                                            className="text-xs font-semibold text-[#d4ff00] hover:underline"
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
                                            className="w-full rounded-lg border border-[#2e3b4e] bg-[#1f083b] px-2.5 py-1.5 text-xs text-[#f4f6f9] focus:border-[#d4ff00]/65 focus:outline-none"
                                          />
                                          <select
                                            value={editStatus}
                                            onChange={(e) => setEditStatus(e.target.value as Status)}
                                            className="w-full rounded-lg border border-[#2e3b4e] bg-[#1f083b] px-2 py-1.5 text-xs text-[#f4f6f9] focus:border-[#d4ff00]/65 focus:outline-none"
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
                                          <p className="mt-2 text-xs leading-relaxed text-[#ffffff]">
                                            {req.value}
                                          </p>
                                          {req.contradictions && req.contradictions.length >= 2 ? (
                                            <div className="mt-2.5 rounded-lg border border-amber-400/35 bg-amber-500/10 p-2">
                                              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                                                Contradiction — both quotes kept
                                              </p>
                                              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                                {req.contradictions.map((entry, idx) => (
                                                  <div
                                                    key={`${entry.messageId}-${idx}`}
                                                    className="rounded-md border border-white/10 bg-[#040206]/80 p-2"
                                                  >
                                                    <p className="font-mono text-[10px] text-amber-200/80">
                                                      msg: {entry.messageId}
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] italic text-[#f5f5f7]">
                                                      &ldquo;{entry.exactQuote}&rdquo;
                                                    </p>
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                          ) : req.exactQuote ? (
                                            <p className="mt-2 border-l-2 border-[#a855f7]/50 pl-2 text-[11px] italic text-[#d4d0e0]">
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
                                                className="rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-[#38e1f5] hover:bg-[#38e1f5]/15"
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
                    <h2 className="font-display text-base font-semibold text-[#ffffff]">
                      {t.mindMap}
                    </h2>
                    <p className="text-xs text-[#d4d0e0]">{t.mindMapSub}</p>
                  </div>
                  <Suspense fallback={<LoadingState label="Loading Evidence Graph…" />}>
                    <RequirementsMindMap
                      requirements={session.requirements}
                      onJumpToQuote={(req) => {
                        setSelectedReqId(req.id);
                        setSection('requirements');
                      }}
                    />
                  </Suspense>
                </section>
              )}

              {/* Deliverables / Task Checklist Section */}
              {(section === 'overview' || section === 'tasks') && (
                <section className="glass-card rounded-2xl p-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-sm font-semibold text-[#ffffff]">
                        {t.taskChecklist}
                      </h2>
                      <p className="text-xs text-[#9e97b0]">{t.taskChecklistSub}</p>
                    </div>
                    <span className="rounded-full bg-[#3d0b63] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#d4ff00]">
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
                              className="mt-0.5 h-4 w-4 accent-[#d4ff00]"
                            />
                            <span
                              className={`text-sm ${
                                isDone ? 'text-[#9e97b0] line-through' : 'text-[#ffffff]'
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
                              className="rounded-lg border border-[#2e3b4e] bg-[#120324] px-2 py-1 text-xs font-medium text-[#d4ff00] focus:border-[#d4ff00]/65 focus:outline-none"
                            >
                              <option value="High">High</option>
                              <option value="Medium">Medium</option>
                              <option value="Low">Low</option>
                            </select>
                            <select
                              value={task.state}
                              onChange={(e) => void setTaskState(task.id, e.target.value as Task['state'])}
                              className="rounded-lg border border-[#2e3b4e] bg-[#120324] px-2 py-1 text-xs font-medium text-[#f4f6f9] focus:border-[#d4ff00]/65 focus:outline-none"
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
                    <h2 className="font-display text-sm font-semibold text-[#ffffff]">
                      {t.newRequestTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#9e97b0]">{t.newRequestSub}</p>
                    <textarea
                      rows={3}
                      value={newRequestText}
                      onChange={(e) => {
                        setNewRequestText(e.target.value);
                        if (newRequestError) setNewRequestError(null);
                      }}
                      placeholder="e.g., Can we also add a wholesale inquiry form?"
                      className="mt-3 w-full rounded-xl border border-[#2e3b4e] bg-[#120324]/85 px-3 py-2 text-sm text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00]/65 focus:outline-none"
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
                    <h2 className="font-display mb-3 text-sm font-semibold text-[#ffffff]">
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
                          <li key={change.id} className="rounded-xl border border-[#2e3b4e] bg-[#120324]/75 p-3">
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
                                    className="rounded border border-[#3d0b63] bg-[#3d0b63] px-2 py-0.5 text-[11px] text-[#f4f6f9] hover:border-[#d4ff00]/50"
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
                                  className="text-xs text-[#d4d0e0] hover:text-white"
                                >
                                  {change.acknowledged ? 'Reopen' : 'Acknowledge'}
                                </button>
                              </div>
                            </div>
                            <p className={`mt-2 text-sm ${change.acknowledged ? 'text-[#9e97b0] line-through' : 'text-[#ffffff]'}`}>
                              {change.text}
                            </p>
                            {change.afterFreeze && (
                              <div className="mt-3 space-y-2 rounded-lg border border-[#2e3b4e] bg-[#1f083b]/70 p-2.5 text-xs">
                                <p className="font-semibold text-[#d4ff00]">
                                  Change Order (Brief v1 stays unchanged)
                                </p>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  <input
                                    type="text"
                                    placeholder="Price (e.g. $350)"
                                    value={change.price ?? ''}
                                    onChange={(e) =>
                                      setFlaggedChanges((prev) =>
                                        prev.map((c) =>
                                          c.id === change.id ? { ...c, price: e.target.value } : c,
                                        ),
                                      )
                                    }
                                    className="rounded border border-[#2e3b4e] bg-[#120324] px-2 py-1 text-xs text-[#f4f6f9]"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Timeline (e.g. +3 days)"
                                    value={change.timeline ?? ''}
                                    onChange={(e) =>
                                      setFlaggedChanges((prev) =>
                                        prev.map((c) =>
                                          c.id === change.id ? { ...c, timeline: e.target.value } : c,
                                        ),
                                      )
                                    }
                                    className="rounded border border-[#2e3b4e] bg-[#120324] px-2 py-1 text-xs text-[#f4f6f9]"
                                  />
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[11px] text-[#8e9bae]">
                                    Client decision:{' '}
                                    <strong className="text-[#f4f6f9]">
                                      {change.clientDecision
                                        ? `${change.clientDecision.toUpperCase()} (${change.decisionAt ?? ''})`
                                        : 'Pending'}
                                    </strong>
                                  </span>
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFlaggedChanges((prev) =>
                                          prev.map((c) =>
                                            c.id === change.id
                                              ? {
                                                  ...c,
                                                  clientDecision: 'accepted',
                                                  decisionAt: new Date().toLocaleTimeString(),
                                                }
                                              : c,
                                          ),
                                        )
                                      }
                                      className="rounded bg-[#d4ff00] px-2 py-0.5 text-[11px] font-bold text-[#120324]"
                                    >
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFlaggedChanges((prev) =>
                                          prev.map((c) =>
                                            c.id === change.id
                                              ? {
                                                  ...c,
                                                  clientDecision: 'declined',
                                                  decisionAt: new Date().toLocaleTimeString(),
                                                }
                                              : c,
                                          ),
                                        )
                                      }
                                      className="rounded border border-[#2e3b4e] bg-[#120324] px-2 py-0.5 text-[11px] text-[#f4f6f9]"
                                    >
                                      Decline
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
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
          className="glass-panel-premium fixed right-5 bottom-5 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#d4ff00]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
