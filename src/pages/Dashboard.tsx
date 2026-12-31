import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Requirement, Task } from '../../shared/types.ts';
const RequirementsMindMap = lazy(() =>
  import('../components/RequirementsMindMap.tsx').then((m) => ({
    default: m.RequirementsMindMap,
  })),
);
import { Starfield } from '../components/Starfield.tsx';
import { CategoryTag, StatusBadge } from '../components/StatusBadge.tsx';
import { apiFetch } from '../lib/api.ts';
import { getIdToken } from '../lib/firebase.ts';
import {
  INITIAL_FREELANCER_THREADS,
  type ConversationMessage,
  type ConversationThread,
  type MessageKind,
  type PriorityLevel,
  type ProjectType,
} from '../mocks/conversations.ts';

const FREELANCER_STORAGE_KEY = 'briefready_freelancer_projects_v2';

const ALL_PROJECT_TYPES: ProjectType[] = [
  'Website',
  'Web App',
  'Mobile App',
  'E-commerce',
  'Design',
  'Branding',
  'Video',
  'Copywriting',
  'Marketing',
  'Photography',
  'Consulting',
  'General',
];

type SimpleFilter = 'all' | 'needs-reply' | 'active' | 'locked';
type SortOption = 'urgent' | 'name' | 'progress';

interface AiChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'live' | 'fallback';
}

function detectProjectType(text: string): ProjectType {
  const lower = text.toLowerCase();
  if (/\b(video|reel|reels|youtube|tiktok|edit|editing|podcast|film|shoot)\b/.test(lower)) {
    return 'Video';
  }
  if (/\b(photo|photos|photoshoot|portrait|menu shoot|lightroom|retouch)\b/.test(lower)) {
    return 'Photography';
  }
  if (/\b(copy|copywriting|blog|article|email sequence|script|headline|newsletter)\b/.test(lower)) {
    return 'Copywriting';
  }
  if (/\b(social media|marketing|seo|ads|campaign|instagram|content calendar)\b/.test(lower)) {
    return 'Marketing';
  }
  if (/\b(consult|consulting|strategy|audit|roadmap|coaching|tutor|advisory)\b/.test(lower)) {
    return 'Consulting';
  }
  if (/\b(brand|branding|identity|logo|packaging|guidelines)\b/.test(lower)) {
    return 'Branding';
  }
  if (/\b(ios|android|mobile app|flutter|react native)\b/.test(lower)) {
    return 'Mobile App';
  }
  if (/\b(shop|store|shopify|e-?commerce|checkout|cart|payment)\b/.test(lower)) {
    return 'E-commerce';
  }
  if (/\b(web app|dashboard|saas|portal|platform|login)\b/.test(lower)) {
    return 'Web App';
  }
  if (/\b(figma|ui\/ux|poster|pitch deck|slides|illustration|design)\b/.test(lower)) {
    return 'Design';
  }
  if (/\b(website|landing page|site|pages?|portfolio|webflow)\b/.test(lower)) {
    return 'Website';
  }
  return 'General';
}

function loadFreelancerThreads(): ConversationThread[] {
  try {
    const raw = localStorage.getItem(FREELANCER_STORAGE_KEY);
    if (!raw) return INITIAL_FREELANCER_THREADS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as ConversationThread[])
      : INITIAL_FREELANCER_THREADS;
  } catch {
    return INITIAL_FREELANCER_THREADS;
  }
}

function statusLabel(thread: ConversationThread): string {
  if (thread.frozen) return 'Locked v1';
  if (thread.stage === 'executing') return 'In progress';
  if (thread.stage === 'review') return 'Needs review';
  return 'Getting started';
}

function statusDot(thread: ConversationThread): string {
  if (thread.frozen) return 'bg-[#d4ff00]';
  if (thread.priority === 'high') return 'bg-rose-400';
  if (thread.stage === 'review') return 'bg-amber-400';
  return 'bg-sky-400';
}

function buildLocalAiAnswer(prompt: string, threads: ConversationThread[]): string {
  const q = prompt.toLowerCase();
  const sorted = [...threads].sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 };
    const pDiff = rank[a.priority ?? 'medium'] - rank[b.priority ?? 'medium'];
    if (pDiff !== 0) return pDiff;
    return (a.daysLeft ?? 999) - (b.daysLeft ?? 999);
  });

  const top = sorted[0];
  if (!top) {
    return 'No active clients yet. Click "+ New Client" to add your first one.';
  }

  if (q.includes('draft') || q.includes('follow-up') || q.includes('message') || q.includes('email')) {
    return `Suggested message for ${top.counterparty.replace(/\s*\(Client\)\s*$/i, '')} (${top.title}):\n\n"Hi! Quick check-in to stay on track for ${top.deadline ?? 'our timeline'}. Could you confirm: ${top.nextAction ?? 'the open items in your brief'}? Once confirmed, I’ll lock the scope and continue."`;
  }

  if (q.includes('deadline') || q.includes('week') || q.includes('summary') || q.includes('open')) {
    const dueSoon = sorted.filter(
      (t) => t.daysLeft !== null && t.daysLeft !== undefined && t.daysLeft <= 7,
    );
    const totalOpen = threads.reduce((s, t) => s + (t.openQuestions ?? 0), 0);
    const lines = dueSoon
      .slice(0, 5)
      .map((t) => `• ${t.title} — due ${t.deadline ?? 'TBD'}`)
      .join('\n');
    return `${threads.length} clients total · ${dueSoon.length} due within 7 days · ${totalOpen} open questions.\n\nSoonest:\n${lines || '• Nothing urgent this week.'}`;
  }

  return `Start with "${top.title}" (${top.counterparty}). Due ${top.deadline ?? 'TBD'}.\n\nNext step: ${top.nextAction ?? 'Open the chat to review their latest message.'}`;
}

function deriveProjectRequirements(thread: ConversationThread): Requirement[] {
  if (thread.requirements && thread.requirements.length > 0) {
    return thread.requirements;
  }
  const reqMsg =
    thread.messages.find((m) => m.kind === 'request') ?? thread.messages[0];
  const quote = reqMsg?.text ?? thread.nextAction ?? thread.title;
  const list: Requirement[] = [
    {
      id: `${thread.id}-req-scope`,
      category: 'pages',
      value: `${thread.projectType ?? 'Project'} scope: ${thread.title}`,
      status: 'CONFIRMED',
      sourceMessageId: reqMsg?.id ?? 'm1',
      exactQuote: quote.slice(0, 90),
      clarificationQuestion: null,
      deferred: false,
    },
  ];
  if (thread.deadline && thread.deadline !== 'TBD') {
    list.push({
      id: `${thread.id}-req-deadline`,
      category: 'deadline',
      value: `Target delivery: ${thread.deadline}`,
      status: thread.frozen ? 'CONFIRMED' : 'UNCLEAR',
      sourceMessageId: reqMsg?.id ?? 'm1',
      exactQuote: quote.slice(0, 60),
      clarificationQuestion: thread.frozen
        ? null
        : `Confirm exact sign-off time for ${thread.deadline}?`,
      deferred: false,
    });
  }
  if ((thread.openQuestions ?? 0) > 0 && thread.nextAction) {
    list.push({
      id: `${thread.id}-req-open`,
      category: 'content',
      value: thread.nextAction,
      status: 'MISSING',
      sourceMessageId: null,
      exactQuote: null,
      clarificationQuestion: `Need client input: ${thread.nextAction}`,
      deferred: false,
    });
  }
  return list;
}

function deriveProjectTasks(
  thread: ConversationThread,
  reqs: Requirement[],
): Task[] {
  if (thread.tasks && thread.tasks.length > 0) {
    return thread.tasks;
  }
  const confirmedReqs = reqs.filter((r) => r.status === 'CONFIRMED' && !r.deferred);
  const items: Task[] = confirmedReqs.map((r, idx) => ({
    id: `${thread.id}-task-${idx}`,
    requirementId: r.id,
    title: r.value,
    state: thread.progress >= 75 ? 'done' : idx === 0 && thread.progress >= 40 ? 'doing' : 'todo',
  }));
  if (thread.nextAction) {
    items.push({
      id: `${thread.id}-task-next`,
      requirementId: reqs[0]?.id ?? `${thread.id}-req-scope`,
      title: thread.nextAction,
      state: thread.progress >= 90 ? 'done' : 'todo',
    });
  }
  return items;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [threads, setThreads] = useState<ConversationThread[]>(() =>
    loadFreelancerThreads(),
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'brief' | 'todos' | 'chat'>('brief');
  const [viewMode, setViewMode] = useState<'cards' | 'rows'>('cards');
  const [filter, setFilter] = useState<SimpleFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProjectType>('all');
  const [sortBy, setSortBy] = useState<SortOption>('urgent');
  const [search, setSearch] = useState('');
  const [composerKind, setComposerKind] = useState<MessageKind>('chat');
  const [draft, setDraft] = useState('');
  const [analysing, setAnalysing] = useState(false);

  // Create New Client modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newProjectType, setNewProjectType] = useState<ProjectType>('General');
  const [newPriority, setNewPriority] = useState<PriorityLevel>('medium');
  const [newDeadline, setNewDeadline] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  // Edit Project modal
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editClient, setEditClient] = useState('');
  const [editType, setEditType] = useState<ProjectType>('General');
  const [editStage, setEditStage] = useState<ConversationThread['stage']>('intake');
  const [editPriority, setEditPriority] = useState<PriorityLevel>('medium');
  const [editDeadline, setEditDeadline] = useState('');
  const [editDaysLeft, setEditDaysLeft] = useState('');
  const [editProgress, setEditProgress] = useState(0);
  const [editNextAction, setEditNextAction] = useState('');
  const [editFrozen, setEditFrozen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // AI Assistant drawer
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState<AiChatEntry[]>([
    {
      id: 'ai-welcome',
      role: 'assistant',
      text: 'Ask me which client needs your attention first, for a calm deadline summary, or to draft a quick follow-up.',
      source: 'live',
    },
  ]);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(FREELANCER_STORAGE_KEY, JSON.stringify(threads));
    } catch {
      // Ignore storage errors
    }
  }, [threads]);

  // Hydrate cloud projects when signed in with Firebase Auth
  useEffect(() => {
    let active = true;
    (async () => {
      const idToken = await getIdToken();
      if (!idToken) return;
      try {
        const res = await apiFetch('/api/sessions');
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          sessions?: Array<{
            id: string;
            title?: string;
            clientName?: string;
            projectType?: string;
            priority?: string;
            deadline?: string | null;
            nextAction?: string;
            frozen?: boolean;
            stage?: string;
            progress?: number;
            lastMessagePreview?: string;
          }>;
        };
        if (!Array.isArray(data.sessions) || data.sessions.length === 0) return;
        setThreads((prev) => {
          const byId = new Map(prev.map((t) => [t.id, t]));
          for (const s of data.sessions!) {
            if (byId.has(s.id)) continue;
            const title = s.title || 'Untitled Project';
            const initials =
              title
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() ?? '')
                .join('') || 'PR';
            byId.set(s.id, {
              id: s.id,
              title,
              counterparty: s.clientName ? `${s.clientName} (Client)` : 'Client',
              projectType: (s.projectType as ProjectType) || 'General',
              priority: (s.priority as PriorityLevel) || 'medium',
              deadline: s.deadline ?? 'TBD',
              nextAction: s.nextAction || undefined,
              frozen: Boolean(s.frozen),
              avatarInitials: initials,
              avatarColor: 'from-[#3d0b63] to-[#d4ff00]',
              stage:
                s.stage === 'review' || s.stage === 'executing' ? s.stage : 'intake',
              progress: typeof s.progress === 'number' ? s.progress : 0,
              unread: 0,
              token: s.id,
              messages: s.lastMessagePreview
                ? [
                    {
                      id: `cloud-${s.id}`,
                      sender: 'client',
                      kind: 'chat',
                      text: s.lastMessagePreview,
                      timestamp: 'Cloud',
                    },
                  ]
                : [],
            });
          }
          return Array.from(byId.values());
        });
      } catch {
        // Offline / guest fallback
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const availableCategories = useMemo(() => {
    const used = new Set<ProjectType>();
    threads.forEach((t) => used.add(t.projectType ?? 'General'));
    return ALL_PROJECT_TYPES.filter((type) => used.has(type));
  }, [threads]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = threads.filter((t) => {
      const matchesFilter =
        filter === 'all' ||
        (filter === 'needs-reply' && (t.unread > 0 || t.priority === 'high')) ||
        (filter === 'active' && t.stage === 'executing') ||
        (filter === 'locked' && Boolean(t.frozen));
      const matchesCategory =
        categoryFilter === 'all' || (t.projectType ?? 'General') === categoryFilter;
      const matchesQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.counterparty.toLowerCase().includes(q) ||
        (t.projectType?.toLowerCase().includes(q) ?? false);
      return matchesFilter && matchesCategory && matchesQuery;
    });

    const priorityRank = { high: 0, medium: 1, low: 2 };
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.counterparty.localeCompare(b.counterparty);
      if (sortBy === 'progress') return a.progress - b.progress;
      const pDiff =
        priorityRank[a.priority ?? 'medium'] - priorityRank[b.priority ?? 'medium'];
      if (pDiff !== 0) return pDiff;
      return (a.daysLeft ?? 999) - (b.daysLeft ?? 999);
    });
  }, [threads, search, filter, categoryFilter, sortBy]);

  const activeThread = activeId
    ? threads.find((t) => t.id === activeId) ?? null
    : null;

  const summary = useMemo(() => {
    const dueSoon = threads.filter(
      (t) => t.daysLeft !== null && t.daysLeft !== undefined && t.daysLeft <= 7,
    ).length;
    const unread = threads.filter((t) => t.unread > 0).length;
    return { total: threads.length, dueSoon, unread };
  }, [threads]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, activeThread?.id]);

  function handleSelectThread(id: string) {
    setActiveId(id);
    setDetailTab('brief');
    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, unread: 0 } : t)),
    );
  }

  function handleToggleTask(thread: ConversationThread, taskId: string) {
    const reqs = deriveProjectRequirements(thread);
    const currentTasks = deriveProjectTasks(thread, reqs);
    const nextTasks: Task[] = currentTasks.map((t) =>
      t.id === taskId
        ? { ...t, state: t.state === 'done' ? 'todo' : 'done' }
        : t,
    );
    const doneCount = nextTasks.filter((t) => t.state === 'done').length;
    const nextProgress =
      nextTasks.length > 0 ? Math.round((doneCount / nextTasks.length) * 100) : thread.progress;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === thread.id
          ? { ...t, tasks: nextTasks, progress: nextProgress }
          : t,
      ),
    );
  }

  function openCreateModal() {
    setCreateError(null);
    setNewProjectTitle('');
    setNewProjectDesc('');
    setNewClientName('');
    setNewProjectType('General');
    setNewPriority('medium');
    setNewDeadline('');
    setCreateOpen(true);
  }

  function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    const title = newProjectTitle.trim();
    const client = newClientName.trim();
    const desc = newProjectDesc.trim();
    if (!title || !client) {
      setCreateError('Please enter both a project name and client name.');
      return;
    }

    const id = `proj-${Date.now()}`;
    const intakeToken = `intake-${Math.random().toString(36).slice(2, 10)}`;
    const initials =
      title
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('') || 'PR';

    const autoType =
      newProjectType !== 'General'
        ? newProjectType
        : detectProjectType(`${title} ${desc}`);

    const newThread: ConversationThread = {
      id,
      title,
      counterparty: `${client} (Client)`,
      description: desc || undefined,
      projectType: autoType,
      intakeToken,
      priority: newPriority,
      deadline: newDeadline.trim() || 'TBD',
      daysLeft: null,
      nextAction: 'Send invite link to client to get started',
      confirmedCount: 0,
      openQuestions: 0,
      frozen: false,
      avatarInitials: initials,
      avatarColor: 'from-pink-500 to-violet-500',
      stage: 'intake',
      progress: 0,
      unread: 0,
      token: 'demo-workspace',
      messages: [
        {
          id: `welcome-${id}`,
          sender: 'freelancer',
          kind: 'chat',
          text: `Project "${title}" created for ${client}. Copy the invite link from the header and send it to ${client} to start chatting.`,
          timestamp: 'Just now',
        },
      ],
    };

    setThreads((prev) => [newThread, ...prev]);
    setCreateOpen(false);
    setCreateError(null);
    setActiveId(id);

    // Sync to Firestore when signed in
    void (async () => {
      const idToken = await getIdToken();
      if (!idToken) return;
      try {
        const res = await apiFetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            clientName: client,
            projectType: autoType,
            priority: newPriority,
            deadline: newDeadline.trim() || 'TBD',
            progress: 0,
            nextAction: newThread.nextAction,
            frozen: false,
          }),
        });
        if (res.ok) {
          const created = (await res.json()) as {
            id?: string;
            intakeToken?: string;
            workspaceToken?: string;
          };
          setThreads((prev) =>
            prev.map((t) =>
              t.id === id
                ? {
                    ...t,
                    id: created.id ?? t.id,
                    intakeToken: created.intakeToken ?? t.intakeToken,
                    token: created.workspaceToken ?? t.token,
                  }
                : t,
            ),
          );
          if (created.id) setActiveId(created.id);
        }
      } catch {
        // Ignore offline error; local state persists
      }
    })();
  }

  function openEditModal(thread: ConversationThread) {
    setEditingId(thread.id);
    setEditTitle(thread.title);
    setEditClient(thread.counterparty.replace(/\s*\(Client\)\s*$/i, ''));
    setEditType(thread.projectType ?? 'General');
    setEditStage(thread.stage);
    setEditPriority(thread.priority ?? 'medium');
    setEditDeadline(thread.deadline ?? 'TBD');
    setEditDaysLeft(
      thread.daysLeft !== null && thread.daysLeft !== undefined
        ? String(thread.daysLeft)
        : '',
    );
    setEditProgress(thread.progress);
    setEditNextAction(thread.nextAction ?? '');
    setEditFrozen(Boolean(thread.frozen));
    setConfirmDelete(false);
  }

  function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const trimmedTitle = editTitle.trim();
    const trimmedClient = editClient.trim();
    if (!trimmedTitle || !trimmedClient) return;

    const parsedDays =
      editDaysLeft.trim() === ''
        ? null
        : Number.isFinite(Number(editDaysLeft))
          ? Math.max(0, Math.round(Number(editDaysLeft)))
          : null;

    setThreads((prev) =>
      prev.map((t) =>
        t.id === editingId
          ? {
              ...t,
              title: trimmedTitle,
              counterparty: `${trimmedClient} (Client)`,
              projectType: editType,
              stage: editStage,
              priority: editPriority,
              deadline: editDeadline.trim() || 'TBD',
              daysLeft: parsedDays,
              progress: editProgress,
              nextAction: editNextAction.trim() || undefined,
              frozen: editFrozen,
            }
          : t,
      ),
    );
    const savedId = editingId;
    setEditingId(null);

    void (async () => {
      const idToken = await getIdToken();
      if (!idToken) return;
      try {
        await apiFetch('/api/session', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: savedId,
            title: trimmedTitle,
            clientName: trimmedClient,
            projectType: editType,
            stage: editStage,
            priority: editPriority,
            deadline: editDeadline.trim() || 'TBD',
            progress: editProgress,
            nextAction: editNextAction.trim() || '',
            frozen: editFrozen,
          }),
        });
      } catch {
        // Local persistence intact
      }
    })();
  }

  function handleDeleteProject() {
    if (!editingId) return;
    const deletedId = editingId;
    setThreads((prev) => prev.filter((t) => t.id !== editingId));
    if (activeId === editingId) setActiveId(null);
    setEditingId(null);
    setConfirmDelete(false);

    void (async () => {
      const idToken = await getIdToken();
      if (!idToken) return;
      try {
        await apiFetch(`/api/session?id=${encodeURIComponent(deletedId)}`, {
          method: 'DELETE',
        });
      } catch {
        // Local persistence intact
      }
    })();
  }

  async function handleCopyInviteLink(thread: ConversationThread) {
    const token = thread.intakeToken ?? thread.token;
    const url = `${window.location.origin}/client?invite=${encodeURIComponent(token)}&freelancer=${encodeURIComponent('BriefReady Freelancer')}&project=${encodeURIComponent(thread.title)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkId(thread.id);
      window.setTimeout(() => setCopiedLinkId(null), 2000);
    } catch {
      setCopiedLinkId(null);
    }
  }

  async function handleAskAi(questionText: string) {
    const cleaned = questionText.trim();
    if (!cleaned || aiLoading) return;

    setAiMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: cleaned },
    ]);
    setAiInput('');
    setAiLoading(true);

    const portfolioSummary = threads
      .slice(0, 15)
      .map(
        (t) =>
          `${t.title} [${t.projectType ?? 'General'}] for ${t.counterparty} | due=${t.deadline ?? 'TBD'} | progress=${t.progress}% | priority=${t.priority ?? 'medium'} | next=${t.nextAction ?? 'none'}`,
      )
      .join('\n');

    let reply = '';
    let source: 'live' | 'fallback' = 'live';
    try {
      const res = await fetch('/api/faq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: `${cleaned}\n\nFreelancer's current clients:\n${portfolioSummary}`,
          mode: 'freelancer',
        }),
      });
      if (!res.ok) throw new Error('FAQ unavailable');
      const data = (await res.json()) as { answer?: string };
      if (!data.answer) throw new Error('Empty reply');
      reply = data.answer;
    } catch {
      reply = buildLocalAiAnswer(cleaned, threads);
      source = 'fallback';
    } finally {
      setAiMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply, source },
      ]);
      setAiLoading(false);
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || !activeThread || analysing) return;

    const msgId = `msg-${Date.now()}`;
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const newMessage: ConversationMessage = {
      id: msgId,
      sender: 'freelancer',
      kind: composerKind,
      text: cleaned,
      timestamp,
    };

    if (composerKind === 'chat' && activeThread.token && !activeThread.token.startsWith('demo')) {
      try {
        await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: activeThread.token, text: cleaned }),
        });
      } catch {
        // Local state persists
      }
    }

    if (composerKind === 'request') {
      setAnalysing(true);
      let aiSummary = { confirmed: 2, unclear: 1, missing: 1 };
      try {
        const res = await fetch('/api/analyse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: activeThread.token, text: cleaned }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            session?: { requirements?: Array<{ status: string }> };
          };
          const reqs = data.session?.requirements ?? [];
          aiSummary = {
            confirmed: reqs.filter((r) => r.status === 'CONFIRMED').length,
            unclear: reqs.filter((r) => r.status === 'UNCLEAR').length,
            missing: reqs.filter((r) => r.status === 'MISSING').length,
          };
        }
      } catch {
        const words = cleaned.split(/\s+/).length;
        aiSummary = {
          confirmed: Math.max(1, Math.min(4, Math.floor(words / 6))),
          unclear: /asap|soon|modern|nice|punchy/i.test(cleaned) ? 1 : 0,
          missing: /later|tbd|not sure|maybe/i.test(cleaned) ? 1 : 0,
        };
      } finally {
        newMessage.aiSummary = aiSummary;
        setAnalysing(false);
      }
    }

    const detectedType =
      composerKind === 'request' ? detectProjectType(cleaned) : undefined;

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              projectType:
                t.projectType && t.projectType !== 'General'
                  ? t.projectType
                  : detectedType ?? t.projectType,
              openQuestions:
                composerKind === 'request' && newMessage.aiSummary
                  ? newMessage.aiSummary.unclear + newMessage.aiSummary.missing
                  : t.openQuestions,
              confirmedCount:
                composerKind === 'request' && newMessage.aiSummary
                  ? newMessage.aiSummary.confirmed
                  : t.confirmedCount,
              messages: [...t.messages, newMessage],
            }
          : t,
      ),
    );
    setDraft('');
  }

  return (
    <div className="relative flex h-screen flex-col overflow-hidden text-slate-100 antialiased">
      <Starfield />

      {/* Minimal Top Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#06050a]/75 px-6 py-4 backdrop-blur-xl sm:px-10">
        <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#f4f6f9]">
          <img
            src="/logo.jpg"
            alt="BriefReady logo"
            className="h-8 w-8 rounded-xl object-cover ring-1 ring-[#3d0b63]"
          />
          BriefReady
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            className="rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            AI Assistant
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            + New Client
          </button>
        </div>
      </header>

      {/* Main View: Calm, Airy Client Overview OR Selected Client Detail */}
      {!activeThread ? (
        <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 overflow-y-auto px-6 py-10 sm:px-10 sm:py-12">
          {/* Calm Header */}
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Your Clients
              </h1>
              <p className="mt-2.5 text-sm text-slate-400">
                {summary.total} clients · {summary.dueSoon} due soon · {summary.unread} waiting for a reply
              </p>
            </div>

            {/* Clean Rows / Cards Switcher */}
            <div className="inline-flex rounded-full border border-white/15 bg-black/35 p-1 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-pressed={viewMode === 'cards'}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'cards'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('rows')}
                aria-pressed={viewMode === 'rows'}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'rows'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Rows
              </button>
            </div>
          </div>

          {/* Light, Uncluttered Controls */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clients or projects…"
              className="min-w-[220px] flex-1 rounded-full border border-white/12 bg-white/[0.04] px-5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/30 focus:outline-none"
            />

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | ProjectType)}
              aria-label="Filter by discipline"
              className="rounded-full border border-white/12 bg-[#0c0916] px-4 py-2.5 text-xs font-medium text-slate-200 focus:border-white/30 focus:outline-none"
            >
              <option value="all">All types</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort clients"
              className="rounded-full border border-white/12 bg-[#0c0916] px-4 py-2.5 text-xs font-medium text-slate-200 focus:border-white/30 focus:outline-none"
            >
              <option value="urgent">Soonest first</option>
              <option value="name">Name A–Z</option>
              <option value="progress">Progress</option>
            </select>
          </div>

          {/* Quiet Filter Tabs */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All'],
                ['needs-reply', 'Needs reply'],
                ['active', 'In progress'],
                ['locked', 'Locked v1'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  filter === key
                    ? 'bg-white/15 text-white ring-1 ring-white/25'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Clients List: Spacious Square Cards OR Airy Rows */}
          {filteredThreads.length === 0 ? (
            <div className="mt-16 rounded-3xl border border-dashed border-white/15 bg-black/20 p-16 text-center">
              <p className="text-base font-medium text-white">No clients found</p>
              <p className="mt-2 text-sm text-slate-400">
                Try clearing your search or add a new client.
              </p>
            </div>
          ) : viewMode === 'cards' ? (
            <div className="mt-9 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {filteredThreads.map((thread) => {
                const clientOnly = thread.counterparty.replace(/\s*\(Client\)\s*$/i, '');
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => handleSelectThread(thread.id)}
                    className="group flex aspect-square flex-col justify-between rounded-3xl border border-white/12 bg-black/30 p-7 text-left backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.05]"
                  >
                    {/* Top: Avatar + Unread / Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${thread.avatarColor} text-sm font-bold text-white shadow-lg`}
                      >
                        {thread.avatarInitials}
                      </div>
                      <div className="flex items-center gap-2">
                        {thread.unread > 0 && (
                          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#d4ff00] px-2 text-[11px] font-bold text-[#120324]">
                            {thread.unread}
                          </span>
                        )}
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${statusDot(thread)}`}
                          title={statusLabel(thread)}
                        />
                      </div>
                    </div>

                    {/* Middle: Calm, scannable identity */}
                    <div className="my-auto py-4">
                      <p className="text-xs font-medium text-slate-400">
                        {thread.projectType ?? 'General'}
                      </p>
                      <h2 className="mt-2 line-clamp-2 text-xl font-semibold leading-snug text-white">
                        {thread.title}
                      </h2>
                      <p className="mt-2 text-sm text-slate-400">{clientOnly}</p>
                    </div>

                    {/* Bottom: Minimal Deadline & Progress */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{statusLabel(thread)}</span>
                        <span className="font-medium text-slate-200">
                          {thread.deadline ?? 'TBD'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-white/75 transition-all"
                          style={{ width: `${thread.progress}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-9 space-y-4">
              {filteredThreads.map((thread) => {
                const clientOnly = thread.counterparty.replace(/\s*\(Client\)\s*$/i, '');
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => handleSelectThread(thread.id)}
                    className="group flex w-full flex-wrap items-center justify-between gap-6 rounded-2xl border border-white/10 bg-black/30 px-6 py-5 text-left backdrop-blur-xl transition duration-200 hover:border-white/25 hover:bg-white/[0.05] sm:flex-nowrap sm:px-7"
                  >
                    {/* Left: Avatar + Name */}
                    <div className="flex min-w-0 flex-1 items-center gap-5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${thread.avatarColor} text-xs font-bold text-white shadow-md`}
                      >
                        {thread.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <h2 className="truncate text-base font-semibold text-white">
                            {thread.title}
                          </h2>
                          {thread.unread > 0 && (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d4ff00] px-1.5 text-[10px] font-bold text-[#120324]">
                              {thread.unread}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-sm text-slate-400">
                          {clientOnly} · {thread.projectType ?? 'General'}
                        </p>
                      </div>
                    </div>

                    {/* Right: Calm Metadata */}
                    <div className="flex shrink-0 items-center gap-8 text-xs">
                      <div className="hidden items-center gap-2 text-slate-300 md:flex">
                        <span className={`h-2 w-2 rounded-full ${statusDot(thread)}`} />
                        <span>{statusLabel(thread)}</span>
                      </div>

                      <div className="w-24">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-white/75"
                            style={{ width: `${thread.progress}%` }}
                          />
                        </div>
                      </div>

                      <span className="w-16 text-right font-medium text-slate-200">
                        {thread.deadline ?? 'TBD'}
                      </span>

                      <span className="text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-white">
                        →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </main>
      ) : (
        /* Full Client Detail & 2-Way Chat View */
        <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
          {/* Calm Left Sidebar */}
          <aside className="hidden w-[290px] shrink-0 flex-col border-r border-white/[0.08] bg-black/30 backdrop-blur-xl md:flex">
            <div className="border-b border-white/[0.08] p-4">
              <button
                type="button"
                onClick={() => setActiveId(null)}
                className="w-full rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-white/10"
              >
                ← All Clients
              </button>
            </div>

            <ul className="flex-1 space-y-1 overflow-y-auto p-3">
              {threads.map((thread) => {
                const selected = activeThread?.id === thread.id;
                return (
                  <li key={thread.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectThread(thread.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                        selected
                          ? 'bg-white/[0.1] text-white'
                          : 'text-slate-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${thread.avatarColor} text-[10px] font-bold text-white`}
                      >
                        {thread.avatarInitials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{thread.title}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {thread.deadline ?? 'TBD'} · {thread.progress}%
                        </p>
                      </div>
                      {thread.unread > 0 && (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4ff00] px-1 text-[9px] font-bold text-[#120324]">
                          {thread.unread}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Right Pane: Full Client Details + Chat */}
          <main className="flex min-w-0 flex-1 flex-col bg-black/15">
            {/* Client Detail Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] bg-[#08060f]/65 px-5 py-4 backdrop-blur-xl sm:px-8">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-200 md:hidden"
                >
                  ← Back
                </button>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activeThread.avatarColor} text-xs font-bold text-white`}
                >
                  {activeThread.avatarInitials}
                </div>
                <div>
                  <h1 className="text-base font-semibold text-white">
                    {activeThread.title}
                  </h1>
                  <p className="text-xs text-slate-400">
                    {activeThread.counterparty} · {activeThread.projectType ?? 'General'} · Due {activeThread.deadline ?? 'TBD'} · {activeThread.progress}%
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(activeThread)}
                  className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/15"
                >
                  Edit Details
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyInviteLink(activeThread)}
                  className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/15"
                >
                  {copiedLinkId === activeThread.id ? 'Copied!' : 'Copy Link'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/workspace/${activeThread.token}`)}
                  className="rounded-full border border-[#3d0b63] bg-[#3d0b63] px-3.5 py-1.5 text-xs font-medium text-[#f4f6f9] transition hover:border-[#d4ff00]/50 hover:bg-[#4d107c]"
                >
                  Full Workspace ↗
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/progress/demo-progress')}
                  className="rounded-full border border-[#d4ff00]/45 bg-[#d4ff00]/15 px-3.5 py-1.5 text-xs font-medium text-[#d4ff00] transition hover:bg-[#d4ff00]/25"
                >
                  Share Progress
                </button>
              </div>
            </div>

            {/* Project Detail Tabs: Brief & Mind Map | To-Do List | Chat */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-white/[0.02] px-5 py-2.5 text-xs sm:px-8">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['brief', 'Brief & Mind Map'],
                    ['todos', 'To-Do List'],
                    ['chat', 'Chat & Requests'],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setDetailTab(tabKey)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      detailTab === tabKey
                        ? 'bg-white text-slate-950'
                        : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {activeThread.nextAction && (
                <span className="text-slate-300">
                  <strong className="font-medium text-white">Next:</strong>{' '}
                  {activeThread.nextAction}
                </span>
              )}
            </div>

            {detailTab === 'brief' ? (
              (() => {
                const reqs = deriveProjectRequirements(activeThread);
                return (
                  <div className="flex-1 space-y-6 overflow-y-auto px-5 py-6 sm:px-8">
                    {/* Verified Brief Requirements */}
                    <section>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-white">
                          Project Brief ({reqs.length} items)
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailTab('chat');
                            setComposerKind('request');
                          }}
                          className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                        >
                          + Run AI Request Check
                        </button>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {reqs.map((req) => (
                          <div
                            key={req.id}
                            className="rounded-2xl border border-white/12 bg-black/30 p-4 backdrop-blur-xl"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <CategoryTag category={req.category} />
                              <StatusBadge status={req.status} />
                            </div>
                            <p className="mt-2.5 text-xs leading-relaxed text-white">
                              {req.value}
                            </p>
                            {req.exactQuote && (
                              <p className="mt-2 border-l-2 border-white/25 pl-2 text-[11px] italic text-slate-400">
                                &ldquo;{req.exactQuote}&rdquo;
                              </p>
                            )}
                            {req.clarificationQuestion && req.status !== 'CONFIRMED' && (
                              <p className="mt-2 text-[11px] text-amber-200">
                                Ask client: {req.clarificationQuestion}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Interactive Mind Map */}
                    <section>
                      <h2 className="mb-3 text-sm font-semibold text-white">
                        Interactive Mind Map
                      </h2>
                      <Suspense fallback={<div className="p-4 text-xs text-[#8e9bae]">Loading Evidence Graph…</div>}>
                        <RequirementsMindMap
                          requirements={reqs}
                          projectName={activeThread.title}
                        />
                      </Suspense>
                    </section>
                  </div>
                );
              })()
            ) : detailTab === 'todos' ? (
              (() => {
                const reqs = deriveProjectRequirements(activeThread);
                const projectTasks = deriveProjectTasks(activeThread, reqs);
                const doneCount = projectTasks.filter((t) => t.state === 'done').length;
                return (
                  <div className="flex-1 space-y-5 overflow-y-auto px-5 py-6 sm:px-8">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-black/30 p-5 backdrop-blur-xl">
                      <div>
                        <h2 className="text-sm font-semibold text-white">
                          Deliverables To-Do List
                        </h2>
                        <p className="mt-1 text-xs text-slate-400">
                          Generated from confirmed brief requirements · {doneCount} of {projectTasks.length} completed
                        </p>
                      </div>
                      <span className="text-lg font-bold text-white">
                        {activeThread.progress}%
                      </span>
                    </div>

                    <ul className="space-y-2.5">
                      {projectTasks.map((task) => {
                        const checked = task.state === 'done';
                        return (
                          <li key={task.id}>
                            <label className="flex cursor-pointer items-center gap-3.5 rounded-2xl border border-white/10 bg-black/30 px-4 py-3.5 text-sm transition hover:border-white/25 hover:bg-white/[0.04]">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleTask(activeThread, task.id)}
                                className="h-4 w-4 rounded accent-[#d4ff00]"
                              />
                              <span
                                className={
                                  checked
                                    ? 'flex-1 text-slate-400 line-through'
                                    : 'flex-1 text-white'
                                }
                              >
                                {task.title}
                              </span>
                              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-slate-300">
                                {task.state}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })()
            ) : (
            <>
            {/* Chat Thread */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-6 sm:px-8">
              {activeThread.messages.map((msg) => {
                const isMine = msg.sender === 'freelancer';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl border px-4 py-3.5 text-sm leading-relaxed sm:max-w-[65%] ${
                        msg.kind === 'request'
                          ? 'border-amber-400/40 bg-amber-500/10 text-white'
                          : isMine
                            ? 'border-white/15 bg-white/[0.1] text-white'
                            : 'border-white/[0.08] bg-white/[0.04] text-slate-100'
                      }`}
                    >
                      {msg.kind === 'request' && (
                        <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                          AI-Verified Request
                        </p>
                      )}
                      <p>{msg.text}</p>
                      {msg.aiSummary && (
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                          <span className="text-[#d4ff00]">
                            {msg.aiSummary.confirmed} Confirmed
                          </span>
                          <span className="text-amber-300">
                            {msg.aiSummary.unclear} Unclear
                          </span>
                          <span className="text-rose-300">
                            {msg.aiSummary.missing} Missing
                          </span>
                        </div>
                      )}
                      <p className="mt-1.5 text-right text-[10px] text-slate-500">
                        {msg.timestamp}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            {/* Dual-Mode Composer */}
            <form
              onSubmit={handleSend}
              className="border-t border-white/[0.08] bg-[#08060f]/75 px-5 py-4 backdrop-blur-xl sm:px-8"
            >
              <div className="mb-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setComposerKind('chat')}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                    composerKind === 'chat'
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => setComposerKind('request')}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                    composerKind === 'request'
                      ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/40'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Request (AI Check)
                </button>
                <span className="ml-auto hidden text-[11px] text-slate-500 sm:inline">
                  {composerKind === 'chat'
                    ? 'Normal chat · 0 AI calls'
                    : 'Runs Proof-or-Ask AI verification'}
                </span>
              </div>

              <div className="flex gap-3">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    composerKind === 'chat'
                      ? 'Write a message…'
                      : 'Paste a project requirement to verify with AI…'
                  }
                  className="flex-1 rounded-full border border-white/15 bg-white/[0.05] px-5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/30 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || analysing}
                  className="rounded-full bg-white px-6 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-slate-200 disabled:opacity-50"
                >
                  {analysing ? 'Checking…' : 'Send'}
                </button>
              </div>
            </form>
            </>
            )}
          </main>
        </div>
      )}

      {/* Create New Client Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-md space-y-4 rounded-3xl border border-white/15 bg-[#0c0916]/95 p-7 shadow-2xl"
          >
            <div>
              <h2 className="text-xl font-semibold text-white">New Client</h2>
              <p className="mt-1 text-xs text-slate-400">
                Works for any freelance discipline. Copy their invite link after saving.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Project name
              </label>
              <input
                type="text"
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="e.g., Brand Identity, Podcast Edit, App UI"
                className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Client name
              </label>
              <input
                type="text"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                placeholder="e.g., Maya Patel"
                className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Type
                </label>
                <select
                  value={newProjectType}
                  onChange={(e) => setNewProjectType(e.target.value as ProjectType)}
                  className="w-full rounded-xl border border-white/15 bg-[#120e20] px-3 py-2.5 text-xs text-white focus:border-white/35 focus:outline-none"
                >
                  {ALL_PROJECT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type === 'General' ? 'Auto-detect' : type}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Deadline
                </label>
                <input
                  type="text"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  placeholder="e.g., Jan 15"
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none"
                />
              </div>
            </div>

            {createError && <p className="text-xs text-rose-400">{createError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-slate-200"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Project Modal (opened from inside Client Detail) */}
      {editingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-white/15 bg-[#0c0916]/95 p-7 shadow-2xl"
          >
            <h2 className="text-xl font-semibold text-white">Edit Client Details</h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Project name
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Client name
                </label>
                <input
                  type="text"
                  value={editClient}
                  onChange={(e) => setEditClient(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Type
                </label>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as ProjectType)}
                  className="w-full rounded-xl border border-white/15 bg-[#120e20] px-2.5 py-2 text-xs text-white focus:outline-none"
                >
                  {ALL_PROJECT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Stage
                </label>
                <select
                  value={editStage}
                  onChange={(e) =>
                    setEditStage(e.target.value as ConversationThread['stage'])
                  }
                  className="w-full rounded-xl border border-white/15 bg-[#120e20] px-2.5 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="intake">Getting started</option>
                  <option value="review">Needs review</option>
                  <option value="executing">In progress</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Priority
                </label>
                <select
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as PriorityLevel)}
                  className="w-full rounded-xl border border-white/15 bg-[#120e20] px-2.5 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Deadline
                </label>
                <input
                  type="text"
                  value={editDeadline}
                  onChange={(e) => setEditDeadline(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Days left
                </label>
                <input
                  type="number"
                  min={0}
                  value={editDaysLeft}
                  onChange={(e) => setEditDaysLeft(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 flex justify-between text-xs font-medium text-slate-300">
                <span>Progress</span>
                <span className="text-white">{editProgress}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={editProgress}
                onChange={(e) => setEditProgress(Number(e.target.value))}
                className="w-full accent-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Next step
              </label>
              <input
                type="text"
                value={editNextAction}
                onChange={(e) => setEditNextAction(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={editFrozen}
                onChange={(e) => setEditFrozen(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-400"
              />
              Lock Brief v1
            </label>

            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              {confirmDelete ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-rose-300">Remove client?</span>
                  <button
                    type="button"
                    onClick={handleDeleteProject}
                    className="rounded-full bg-rose-500 px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="text-xs text-rose-300 hover:text-rose-200"
                >
                  Delete
                </button>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-slate-200"
                >
                  Save
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Calm AI Assistant Drawer */}
      {aiOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0b0815]/95 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
              <h2 className="text-base font-semibold text-white">AI Assistant</h2>
              <button
                type="button"
                onClick={() => setAiOpen(false)}
                className="rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300 hover:bg-white/10"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-white/[0.08] px-6 py-4">
              {[
                'Who should I reply to first?',
                'Summarize my deadlines',
                'Draft a quick follow-up',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleAskAi(prompt)}
                  className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-200 transition hover:bg-white/10"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {aiMessages.map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-2xl border px-4 py-3 text-xs leading-relaxed whitespace-pre-line ${
                    entry.role === 'user'
                      ? 'ml-10 border-white/20 bg-white/[0.1] text-white'
                      : 'mr-6 border-white/[0.08] bg-white/[0.04] text-slate-200'
                  }`}
                >
                  {entry.text}
                  {entry.source === 'fallback' && (
                    <p className="mt-2 text-[10px] text-amber-300/80">
                      Offline summary (live /api/faq unreachable)
                    </p>
                  )}
                </div>
              ))}
              {aiLoading && <p className="text-xs text-slate-400">Thinking…</p>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskAi(aiInput);
              }}
              className="flex gap-2.5 border-t border-white/10 p-5"
            >
              <input
                type="text"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="Ask anything about your clients…"
                className="flex-1 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!aiInput.trim() || aiLoading}
                className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50"
              >
                Ask
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
