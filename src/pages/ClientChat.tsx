import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type { Requirement } from '../../shared/types.ts';
import { Starfield } from '../components/Starfield.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';

const STORAGE_KEY = 'briefready_client_chats_v1';

interface ClientChatMessage {
  id: string;
  sender: 'client' | 'freelancer';
  kind: 'chat' | 'request';
  text: string;
  timestamp: string;
  requestSummary?: {
    confirmed: number;
    unclear: number;
    missing: number;
    deferred: number;
  };
}

interface FreelancerThread {
  id: string;
  token: string;
  freelancerName: string;
  projectTitle: string;
  createdAt: string;
  messages: ClientChatMessage[];
  requirements?: Requirement[];
}

function makeDemoFreelancerThread(): FreelancerThread {
  return {
    id: 'fl-demo-eklavya',
    token: 'demo-intake',
    freelancerName: 'Eklavya Studio',
    projectTitle: 'Harbor Roast Coffee Website',
    createdAt: new Date().toISOString(),
    messages: [
      {
        id: 'demo-f1',
        sender: 'freelancer',
        kind: 'chat',
        text: 'Hi! Chat casually with me anytime here, or click "+ Put a Request" below when sending your official project requirements.',
        timestamp: '10:05 AM',
      },
      {
        id: 'demo-c1',
        sender: 'client',
        kind: 'request',
        text: 'Build a 5-page coffee shop website with a contact form. Launch ASAP, and I’ll send page names later.',
        timestamp: '10:09 AM',
        requestSummary: { confirmed: 2, unclear: 1, missing: 1, deferred: 0 },
      },
    ],
    requirements: [
      {
        id: 'demo-r1',
        category: 'pages',
        value: '5-page coffee shop website',
        status: 'CONFIRMED',
        sourceMessageId: 'demo-c1',
        exactQuote: '5-page coffee shop website',
        clarificationQuestion: null,
        deferred: false,
      },
      {
        id: 'demo-r2',
        category: 'feature',
        value: 'Contact form',
        status: 'CONFIRMED',
        sourceMessageId: 'demo-c1',
        exactQuote: 'contact form',
        clarificationQuestion: null,
        deferred: false,
      },
      {
        id: 'demo-r3',
        category: 'deadline',
        value: 'Timeline: "ASAP"',
        status: 'UNCLEAR',
        sourceMessageId: 'demo-c1',
        exactQuote: 'ASAP',
        clarificationQuestion: 'What exact target launch date works best?',
        deferred: false,
      },
      {
        id: 'demo-r4',
        category: 'content',
        value: 'Page names not listed yet',
        status: 'MISSING',
        sourceMessageId: null,
        exactQuote: null,
        clarificationQuestion: 'Which 5 pages do you want (e.g. Home, About, Menu, Shop, Contact)?',
        deferred: false,
      },
    ],
  };
}

function loadThreads(): FreelancerThread[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [makeDemoFreelancerThread()];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as FreelancerThread[])
      : [makeDemoFreelancerThread()];
  } catch {
    return [makeDemoFreelancerThread()];
  }
}

function saveThreads(threads: FreelancerThread[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
  } catch {
    // Ignore storage quota errors
  }
}

function extractToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const invite = url.searchParams.get('invite');
      if (invite) return invite;
      const parts = url.pathname.split('/').filter(Boolean);
      return parts[parts.length - 1] ?? '';
    }
  } catch {
    // Treat as plain token
  }
  const parts = trimmed.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? trimmed;
}

function fallbackAnalyse(text: string): Requirement[] {
  const items: Requirement[] = [];
  const lower = text.toLowerCase();

  const pageMatch = text.match(/\b(\d+)\s*-?\s*pages?\b/i);
  if (pageMatch) {
    items.push({
      id: 'req-pages',
      category: 'pages',
      value: `${pageMatch[1]} pages`,
      status: 'CONFIRMED',
      sourceMessageId: 'draft',
      exactQuote: pageMatch[0],
      clarificationQuestion: null,
      deferred: false,
    });
  }

  if (lower.includes('contact form') || lower.includes('booking') || lower.includes('shop') || lower.includes('store')) {
    const match = lower.includes('contact form')
      ? 'contact form'
      : lower.includes('booking')
        ? 'booking'
        : lower.includes('shop')
          ? 'shop'
          : 'store';
    items.push({
      id: 'req-feature',
      category: 'feature',
      value: `Include ${match}`,
      status: 'CONFIRMED',
      sourceMessageId: 'draft',
      exactQuote: match,
      clarificationQuestion: null,
      deferred: false,
    });
  }

  if (lower.includes('asap') || lower.includes('soon') || lower.includes('next month')) {
    const qMatch = text.match(/asap|soon|next month/i)?.[0] ?? 'soon';
    items.push({
      id: 'req-deadline',
      category: 'deadline',
      value: `Timeline: "${qMatch}"`,
      status: 'UNCLEAR',
      sourceMessageId: 'draft',
      exactQuote: qMatch,
      clarificationQuestion: 'What exact target launch date works best for you?',
      deferred: false,
    });
  }

  if (lower.includes('modern') || lower.includes('clean') || lower.includes('minimal')) {
    const dMatch = text.match(/modern|clean|minimal/i)?.[0] ?? 'modern';
    items.push({
      id: 'req-design',
      category: 'design',
      value: `Design style: "${dMatch}"`,
      status: 'UNCLEAR',
      sourceMessageId: 'draft',
      exactQuote: dMatch,
      clarificationQuestion: 'Do you have 1–2 reference websites or brand colors you like?',
      deferred: false,
    });
  }

  if (!lower.includes('about') && !lower.includes('pricing') && !lower.includes('home')) {
    items.push({
      id: 'req-missing-pages',
      category: 'pages',
      value: 'Specific page names not listed yet',
      status: 'MISSING',
      sourceMessageId: null,
      exactQuote: null,
      clarificationQuestion: 'Which exact pages do you need (e.g., Home, About, Services, Contact)?',
      deferred: false,
    });
  }

  if (items.length === 0) {
    items.push({
      id: 'req-scope',
      category: 'feature',
      value: text.slice(0, 90),
      status: 'CONFIRMED',
      sourceMessageId: 'draft',
      exactQuote: text.slice(0, 90),
      clarificationQuestion: null,
      deferred: false,
    });
  }

  return items;
}

export default function ClientChat() {
  const { token: pathToken } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [threads, setThreads] = useState<FreelancerThread[]>(() => loadThreads());
  const [activeId, setActiveId] = useState<string | null>(() => {
    const saved = loadThreads();
    return saved[0]?.id ?? null;
  });

  // Join by invite link form
  const [inviteInput, setInviteInput] = useState('');
  const [freelancerLabel, setFreelancerLabel] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [clientTab, setClientTab] = useState<'chat' | 'brief'>('chat');

  // Normal chat composer
  const [chatDraft, setChatDraft] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  // Full-screen "Put a Request" modal/tab state
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestText, setRequestText] = useState('');
  const [requestError, setRequestError] = useState<string | null>(null);
  const [analysing, setAnalysing] = useState(false);
  const [aiModeLabel, setAiModeLabel] = useState<'live' | 'fallback' | null>(null);
  const [analysedReqs, setAnalysedReqs] = useState<Requirement[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [readbackOpenId, setReadbackOpenId] = useState<string | null>(null);
  const [readbackDraft, setReadbackDraft] = useState('');

  async function handleReadbackDecision(
    reqId: string,
    decision: 'yes' | 'no' | 'change',
    answer?: string,
  ) {
    if (!activeThread) return;
    if (decision === 'no' || decision === 'change') {
      if (!answer?.trim()) {
        setReadbackOpenId(reqId);
        setReadbackDraft('');
      }
    }
    const nowIso = new Date().toISOString();
    try {
      await fetch('/api/readback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: activeThread.token,
          requirementId: reqId,
          decision,
          ...(answer?.trim() ? { answer: answer.trim() } : {}),
          actor: 'Client',
        }),
      });
    } catch {
      // Keep local readback state responsive
    }

    setAnalysedReqs((prev) =>
      prev
        ? prev.map((r) => {
            if (r.id !== reqId) return r;
            if (decision === 'yes') {
              return {
                ...r,
                status: 'CLIENT_CONFIRMED' as const,
                clarificationQuestion: null,
                lastChangedBy: 'Client',
                lastChangedAt: nowIso,
              };
            }
            return {
              ...r,
              status: 'UNCLEAR' as const,
              value: answer?.trim() ? `${r.value} (Client note: ${answer.trim()})` : r.value,
              lastChangedBy: 'Client',
              lastChangedAt: nowIso,
            };
          })
        : prev,
    );
    if (answer?.trim()) {
      setReadbackOpenId(null);
      setReadbackDraft('');
    }
  }

  useEffect(() => {
    saveThreads(threads);
  }, [threads]);

  // Auto-open & permanently save chat when arriving via freelancer invite link or /intake/:token
  useEffect(() => {
    const inviteToken = (searchParams.get('invite') ?? pathToken)?.trim();
    if (!inviteToken) return;

    const nameFromLink = searchParams.get('freelancer')?.trim() || `Freelancer (${inviteToken.slice(0, 6)})`;
    const projectFromLink = searchParams.get('project')?.trim() || 'Project Conversation';

    setThreads((prev) => {
      const existing = prev.find((t) => t.token === inviteToken);
      if (existing) {
        setActiveId(existing.id);
        return prev;
      }
      const id = `fl-${Date.now()}`;
      const newThread: FreelancerThread = {
        id,
        token: inviteToken,
        freelancerName: nameFromLink,
        projectTitle: projectFromLink,
        createdAt: new Date().toISOString(),
        messages: [
          {
            id: `sys-${id}`,
            sender: 'freelancer',
            kind: 'chat',
            text: `Hi! Connected with ${nameFromLink}. Chat casually anytime, or click "Put a Request" inside the chat box to send an official AI-checked project request.`,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ],
      };
      setActiveId(id);
      return [newThread, ...prev];
    });

    // Clear query params cleanly after saving
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const activeThread = threads.find((t) => t.id === activeId) ?? null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, activeThread?.id]);

  function handleJoinInvite(e: FormEvent) {
    e.preventDefault();
    setInviteError(null);
    const token = extractToken(inviteInput);
    if (!token) {
      setInviteError('Please paste a valid invite link or code from your freelancer.');
      return;
    }

    const existing = threads.find((t) => t.token === token);
    if (existing) {
      setActiveId(existing.id);
      setInviteInput('');
      setFreelancerLabel('');
      return;
    }

    const name = freelancerLabel.trim() || `Freelancer (${token.slice(0, 6)})`;
    const id = `fl-${Date.now()}`;
    const newThread: FreelancerThread = {
      id,
      token,
      freelancerName: name,
      projectTitle: 'Project Conversation',
      createdAt: new Date().toISOString(),
      messages: [
        {
          id: `sys-${id}`,
          sender: 'freelancer',
          kind: 'chat',
          text: `Connected with ${name}. Send normal messages here, or click "Put a Request" to submit an official brief checked by AI.`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveId(id);
    setInviteInput('');
    setFreelancerLabel('');
  }

  async function handleSendChat(e: FormEvent) {
    e.preventDefault();
    const cleaned = chatDraft.trim();
    if (!cleaned || !activeThread) return;

    const msg: ClientChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'client',
      kind: 'chat',
      text: cleaned,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id ? { ...t, messages: [...t.messages, msg] } : t,
      ),
    );
    setChatDraft('');

    if (activeThread.token && !activeThread.token.startsWith('demo')) {
      try {
        await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: activeThread.token, text: cleaned }),
        });
      } catch {
        // Local state already persisted in localStorage
      }
    }
  }

  function openRequestTab(seedText?: string) {
    const initial = (seedText ?? chatDraft).trim();
    setRequestError(null);
    setRequestText(initial);
    setAnalysedReqs(null);
    setAnswers({});
    setRequestOpen(true);
    if (initial) {
      void handleAnalyseRequest(initial);
    }
  }

  async function handleAnalyseRequest(overrideText?: string) {
    const cleaned = (overrideText ?? requestText).trim();
    if (!cleaned || !activeThread) {
      setRequestError('Please describe what you need before running AI check.');
      return;
    }
    setRequestError(null);
    setAnalysing(true);
    setAiModeLabel(null);
    try {
      const res = await fetch('/api/analyse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: activeThread.token, text: cleaned }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          session?: { requirements?: Requirement[] };
          liveAi?: boolean;
        };
        if (data.session?.requirements) {
          setAnalysedReqs(data.session.requirements);
          setAiModeLabel('live');
          setAnalysing(false);
          return;
        }
      } else {
        const errData = (await res.json().catch(() => null)) as { error?: string } | null;
        if (errData?.error) {
          setRequestError(errData.error);
          setAnalysing(false);
          return;
        }
      }
    } catch {
      // Fallback below keeps demo/offline smooth
    }
    setAnalysedReqs(fallbackAnalyse(cleaned));
    setAiModeLabel('fallback');
    setAnalysing(false);
  }

  function handleToggleDefer(reqId: string) {
    setAnalysedReqs((prev) =>
      prev
        ? prev.map((r) => (r.id === reqId ? { ...r, deferred: !r.deferred } : r))
        : prev,
    );
  }

  function handleSendOfficialRequest() {
    if (!activeThread || !analysedReqs) return;
    const cleaned = requestText.trim();
    if (!cleaned) return;

    const finalReqs = analysedReqs.map((r) => {
      const reply = answers[r.id]?.trim();
      if (reply && !r.deferred) {
        return { ...r, status: 'CONFIRMED' as const, value: `${r.value} → ${reply}` };
      }
      return r;
    });

    const summary = {
      confirmed: finalReqs.filter((r) => r.status === 'CONFIRMED').length,
      unclear: finalReqs.filter((r) => r.status === 'UNCLEAR' && !r.deferred).length,
      missing: finalReqs.filter((r) => r.status === 'MISSING' && !r.deferred).length,
      deferred: finalReqs.filter((r) => r.deferred).length,
    };

    const answeredNotes = finalReqs
      .filter((r) => answers[r.id]?.trim() && !r.deferred)
      .map((r) => `• ${r.category}: ${answers[r.id].trim()}`)
      .join('\n');

    const fullText = answeredNotes
      ? `${cleaned}\n\nClarifications added:\n${answeredNotes}`
      : cleaned;

    const requestMessage: ClientChatMessage = {
      id: `req-${Date.now()}`,
      sender: 'client',
      kind: 'request',
      text: fullText,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      requestSummary: summary,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: [...t.messages, requestMessage],
              requirements: finalReqs,
            }
          : t,
      ),
    );

    // Return smoothly to normal chat box
    setRequestOpen(false);
    setRequestText('');
    setChatDraft('');
    setAnalysedReqs(null);
    setAnswers({});
  }

  const openQuestions = (analysedReqs ?? []).filter(
    (r) => r.status === 'UNCLEAR' || r.status === 'MISSING',
  );

  return (
    <div className="relative flex h-screen flex-col overflow-hidden text-slate-100 antialiased">
      <Starfield />

      {/* Top Header */}
      <header className="relative z-10 flex items-center justify-between gap-3 border-b border-[#2e3b4e]/60 bg-[#120324]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#f4f6f9]">
            <img
              src="/logo.jpg"
              alt="BriefReady logo"
              className="h-8 w-8 rounded-xl object-cover ring-1 ring-[#3d0b63]"
            />
            BriefReady
          </Link>
          <span className="rounded-full border border-[#d4ff00]/45 bg-[#d4ff00]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#d4ff00]">
            Client Chats
          </span>
        </div>

        <Link
          to="/"
          className="rounded-xl border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
        >
          Back home
        </Link>
      </header>

      {/* Main Split Window */}
      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar: Recent Freelancer Chats (hidden on mobile when a chat is active) */}
        <aside
          className={`w-full shrink-0 flex-col border-r border-white/10 bg-black/35 backdrop-blur-xl md:flex md:max-w-[310px] ${
            activeThread ? 'hidden' : 'flex'
          }`}
        >
          <form onSubmit={handleJoinInvite} className="space-y-2 border-b border-white/10 p-3">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Open Freelancer Invite Link
            </p>
            <input
              type="text"
              value={freelancerLabel}
              onChange={(e) => setFreelancerLabel(e.target.value)}
              placeholder="Freelancer name (e.g. Eklavya)"
              className="w-full rounded-lg border border-[#2e3b4e] bg-[#1f083b] px-3 py-1.5 text-xs text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00]/65 focus:outline-none"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                placeholder="Paste invite link or code…"
                className="min-w-0 flex-1 rounded-lg border border-[#2e3b4e] bg-[#1f083b] px-3 py-1.5 text-xs text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00]/65 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-[#d4ff00] px-3 py-1.5 text-xs font-semibold text-[#120324] transition hover:brightness-110"
              >
                Open
              </button>
            </div>
            {inviteError && (
              <p className="text-[11px] text-rose-400">{inviteError}</p>
            )}
          </form>

          <div className="flex-1 overflow-y-auto">
            {threads.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm font-semibold text-slate-200">
                  No chats yet
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  When a freelancer sends you an invite link, click it or paste it
                  above. Your conversation will stay saved here permanently.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {threads.map((thread) => {
                  const last = thread.messages[thread.messages.length - 1];
                  const selected = thread.id === activeId;
                  return (
                    <li key={thread.id}>
                      <button
                        type="button"
                        onClick={() => setActiveId(thread.id)}
                        className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                          selected
                            ? 'bg-[#1f083b] ring-1 ring-inset ring-[#d4ff00]/50'
                            : 'hover:bg-[#1f083b]/60'
                        }`}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3d0b63] to-[#d4ff00] text-xs font-bold text-[#f4f6f9]">
                          {thread.freelancerName.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">
                            {thread.freelancerName}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {thread.projectTitle}
                          </p>
                          <p className="mt-1 truncate text-xs text-slate-300/90">
                            {last?.kind === 'request' ? '[REQUEST] ' : ''}
                            {last?.text ?? ''}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right Pane: Normal Chat Window */}
        <main className="flex min-w-0 flex-1 flex-col bg-black/15">
          {!activeThread ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="max-w-md rounded-3xl border border-white/15 bg-black/30 p-8 backdrop-blur-xl">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#d4ff00]">
                  Client Inbox
                </p>
                <h1 className="mt-2 text-2xl font-bold text-white">
                  No active conversation
                </h1>
                <p className="mt-2 text-sm text-slate-400">
                  Open an invite link from your freelancer (on the left) to start
                  a permanent chat where you can talk normally or click{' '}
                  <strong className="text-white">Put a Request</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const demo = makeDemoFreelancerThread();
                    setThreads((prev) => {
                      const exists = prev.find((t) => t.id === demo.id);
                      if (exists) return prev;
                      return [demo, ...prev];
                    });
                    setActiveId(demo.id);
                  }}
                  className="mt-5 rounded-xl bg-[#d4ff00] px-5 py-2.5 text-xs font-semibold text-[#120324] transition hover:brightness-110"
                >
                  Try Demo Freelancer Chat
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Active Freelancer Header + Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2e3b4e]/60 bg-[#120324]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveId(null)}
                    className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-slate-200 md:hidden"
                  >
                    ← Chats
                  </button>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3d0b63] to-[#d4ff00] text-xs font-bold text-[#f4f6f9]">
                    {activeThread.freelancerName.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h1 className="text-sm font-bold text-white">
                      {activeThread.freelancerName}
                    </h1>
                    <p className="text-[11px] text-slate-400">
                      {activeThread.projectTitle} · Saved permanently
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setClientTab('chat')}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      clientTab === 'chat'
                        ? 'bg-[#d4ff00] text-[#120324]'
                        : 'border border-[#2e3b4e] bg-[#1f083b] text-[#8e9bae] hover:text-[#f4f6f9]'
                    }`}
                  >
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setClientTab('brief')}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      clientTab === 'brief'
                        ? 'bg-[#d4ff00] text-[#120324]'
                        : 'border border-[#2e3b4e] bg-[#1f083b] text-[#8e9bae] hover:text-[#f4f6f9]'
                    }`}
                  >
                    My Brief &amp; Progress
                  </button>
                </div>
              </div>

              {clientTab === 'brief' ? (
                <div className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-6">
                  {(!activeThread.requirements || activeThread.requirements.length === 0) ? (
                    <div className="rounded-2xl border border-dashed border-white/15 bg-black/25 p-8 text-center">
                      <p className="text-sm font-semibold text-white">
                        No official brief sent yet
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Click &ldquo;+ Put a Request&rdquo; in Chat to create a verified brief with your freelancer.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setClientTab('chat');
                          openRequestTab();
                        }}
                        className="mt-4 rounded-xl border border-amber-400/40 bg-amber-500/20 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/30"
                      >
                        + Put a Request
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-2xl border border-white/12 bg-black/30 p-5 backdrop-blur-xl">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-semibold text-white">
                            Your Confirmed &amp; Open Scope
                          </h2>
                          <span className="text-xs font-semibold text-[#d4ff00]">
                            {activeThread.requirements.filter((r) => r.status === 'CONFIRMED').length} / {activeThread.requirements.length} Confirmed
                          </span>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#2e3b4e]/60">
                          <div
                            className="h-full rounded-full bg-[#d4ff00] transition-all"
                            style={{
                              width: `${Math.round(
                                (activeThread.requirements.filter((r) => r.status === 'CONFIRMED').length /
                                  activeThread.requirements.length) *
                                  100,
                              )}%`,
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {activeThread.requirements.map((req) => (
                          <div
                            key={req.id}
                            className="rounded-2xl border border-white/12 bg-black/30 p-4 backdrop-blur-xl"
                          >
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                              <span className="text-slate-400">{req.category}</span>
                              <span
                                className={
                                  req.status === 'CONFIRMED'
                                    ? 'text-[#d4ff00]'
                                    : req.status === 'UNCLEAR'
                                      ? 'text-amber-300'
                                      : 'text-rose-300'
                                }
                              >
                                {req.status}
                              </span>
                            </div>
                            <p className="mt-2 text-xs text-white">{req.value}</p>
                            {req.exactQuote && (
                              <p className="mt-2 border-l-2 border-white/20 pl-2 text-[11px] italic text-slate-400">
                                &ldquo;{req.exactQuote}&rdquo;
                              </p>
                            )}
                            {req.clarificationQuestion && req.status !== 'CONFIRMED' && (
                              <p className="mt-2 text-[11px] text-amber-200">
                                Question: {req.clarificationQuestion}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
              <>
              {/* Scrollable Chat Thread */}
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
                {activeThread.messages.map((msg) => {
                  const isClient = msg.sender === 'client';
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isClient ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl border px-4 py-3 text-sm leading-relaxed sm:max-w-[68%] ${
                          msg.kind === 'request'
                            ? 'border-[#d4ff00]/45 bg-gradient-to-br from-[#3d0b63]/85 to-[#1f083b] text-[#f4f6f9] shadow-[0_0_24px_rgba(212,255,0,0.12)]'
                            : isClient
                              ? 'border-[#3d0b63] bg-[#3d0b63]/80 text-[#f4f6f9]'
                              : 'border-[#2e3b4e] bg-[#1f083b]/95 text-[#f4f6f9]'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-3">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                            {isClient ? 'You' : activeThread.freelancerName}
                          </span>
                          {msg.kind === 'request' && (
                            <span className="rounded-full border border-amber-300/40 bg-amber-400/20 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-200">
                              Official Request
                            </span>
                          )}
                        </div>
                        <p>{msg.text}</p>
                        {msg.requestSummary && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2 text-[10px] font-semibold">
                            <span className="rounded-full bg-[#d4ff00]/20 px-2 py-0.5 text-[#d4ff00]">
                              {msg.requestSummary.confirmed} Confirmed
                            </span>
                            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">
                              {msg.requestSummary.unclear} Unclear
                            </span>
                            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-rose-200">
                              {msg.requestSummary.missing} Missing
                            </span>
                            {msg.requestSummary.deferred > 0 && (
                              <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-200">
                                {msg.requestSummary.deferred} Deferred
                              </span>
                            )}
                          </div>
                        )}
                        <p className="mt-1.5 text-right text-[10px] text-slate-400">
                          {msg.timestamp}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {/* Normal Chat Box WITH Special Prompt Button Above & Near Send */}
              <form
                onSubmit={handleSendChat}
                className="border-t border-[#2e3b4e]/60 bg-[#120324]/85 p-3 backdrop-blur-xl sm:p-4"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
                  <span className="text-[11px] text-slate-400">
                    Chat casually below, or open the Prompt Window to classify &amp; answer missing details before sending.
                  </span>
                  <button
                    type="button"
                    onClick={() => openRequestTab()}
                    className="rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-500/30"
                  >
                    Prompt Window (AI Check)
                  </button>
                </div>

                <div className="flex items-center gap-2 rounded-2xl border border-[#2e3b4e] bg-[#1f083b]/90 p-1.5 focus-within:border-[#d4ff00]/65">
                  <button
                    type="button"
                    onClick={() => openRequestTab()}
                    className="shrink-0 rounded-xl border border-amber-400/40 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30"
                  >
                    + Put a Request
                  </button>
                  <input
                    type="text"
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    placeholder="Type a normal message and press Enter…"
                    className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!chatDraft.trim()}
                    className="shrink-0 rounded-xl bg-[#d4ff00] px-4 py-2 text-sm font-semibold text-[#120324] transition hover:brightness-110 disabled:opacity-40"
                  >
                    Send
                  </button>
                </div>
              </form>
              </>
              )}
            </>
          )}
        </main>
      </div>

      {/* Full-Screen "Put a Request" AI Tab */}
      {requestOpen && activeThread && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#120324]/55 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-8">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                Official Request · AI Proof Check
              </p>
              <h2 className="text-lg font-bold text-white">
                Send a Request to {activeThread.freelancerName}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setRequestOpen(false)}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15"
            >
              Back to Chat
            </button>
          </div>

          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 overflow-y-auto px-5 py-6 sm:px-8">
            {/* Step 1: Write actual request */}
            <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-5">
              <label
                htmlFor="official-request-input"
                className="text-sm font-semibold text-white"
              >
                1. Describe what you need
              </label>
              <p className="mt-1 text-xs text-slate-400">
                Our AI checks what is clear, unclear, or missing before sending it to{' '}
                {activeThread.freelancerName}.
              </p>
              <textarea
                id="official-request-input"
                rows={4}
                value={requestText}
                onChange={(e) => setRequestText(e.target.value)}
                placeholder="e.g., Build a modern 5-page website with a contact form. Launch ASAP."
                className="mt-3 w-full rounded-xl border border-white/15 bg-black/40 p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
              />
              {requestError && (
                <p className="mt-2 text-xs text-rose-400">{requestError}</p>
              )}
              <button
                type="button"
                onClick={() => void handleAnalyseRequest()}
                disabled={analysing}
                className="mt-3 rounded-xl bg-[#d4ff00] px-5 py-2.5 text-sm font-bold text-[#120324] transition hover:brightness-110 disabled:opacity-50"
              >
                {analysing ? 'Checking with AI…' : 'Analyse Request with AI'}
              </button>
            </div>

            {/* Step 2: Review Clear / Unclear / Missing + Answer Questions */}
            {analysedReqs && (
              <div className="space-y-5">
                {aiModeLabel && (
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-[11px]">
                    <span className={aiModeLabel === 'live' ? 'font-semibold text-[#d4ff00]' : 'font-semibold text-[#8e9bae]'}>
                      {aiModeLabel === 'live'
                        ? 'Live Gemini AI · Proof-or-Ask Verified'
                        : 'Offline / Demo Fallback (live AI unreachable)'}
                    </span>
                    <span className="text-slate-400">
                      3-Column Classification
                    </span>
                  </div>
                )}
                <div className="grid gap-4 md:grid-cols-3">
                  {(['CONFIRMED', 'UNCLEAR', 'MISSING'] as const).map((status) => {
                    const items = analysedReqs.filter((r) =>
                      status === 'CONFIRMED'
                        ? r.status === 'CONFIRMED' || r.status === 'CLIENT_CONFIRMED'
                        : r.status === status,
                    );
                    const color =
                      status === 'CONFIRMED'
                        ? 'border-[#d4ff00]/45 bg-[#1f083b] text-[#d4ff00]'
                        : status === 'UNCLEAR'
                          ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                          : 'border-rose-400/30 bg-rose-500/10 text-rose-200';

                    return (
                      <div key={status} className={`rounded-2xl border p-4 ${color}`}>
                        <p className="font-mono text-[11px] font-bold uppercase tracking-wider">
                          {status} ({items.length})
                        </p>
                        {items.length === 0 ? (
                          <p className="mt-2 text-xs opacity-70">None</p>
                        ) : (
                          <ul className="mt-2 space-y-2 text-xs text-white">
                            {items.map((item) => (
                              <li
                                key={item.id}
                                className="rounded-lg bg-black/30 px-2.5 py-2"
                              >
                                <p className="font-medium">{item.value}</p>
                                {item.exactQuote && (
                                  <p className="mt-1 italic text-slate-300">
                                    &ldquo;{item.exactQuote}&rdquo;
                                  </p>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Phase 6: Read-Back Card */}
                <div
                  data-testid="readback-card"
                  className="rounded-2xl border border-[#3d0b63] bg-[#1f083b]/85 p-5"
                >
                  <h3 className="text-sm font-bold text-[#f4f6f9]">
                    Here&rsquo;s what I understood
                  </h3>
                  <p className="mt-1 text-xs text-[#8e9bae]">
                    Confirm each item with Yes, or click No / Change to clarify (keeps it Unclear until resolved).
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {analysedReqs.map((req) => (
                      <li
                        key={`rb-${req.id}`}
                        data-testid={`readback-row-${req.id}`}
                        className="rounded-xl border border-[#2e3b4e] bg-[#120324]/85 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <StatusBadge status={req.status} />
                            <p className="font-medium text-[#f4f6f9]">{req.value}</p>
                            {req.exactQuote && (
                              <p className="italic text-[#8e9bae]">
                                Quote: &ldquo;{req.exactQuote}&rdquo;
                              </p>
                            )}
                            {req.lastChangedBy && req.lastChangedAt && (
                              <p className="text-[10px] text-[#8e9bae]">
                                Updated by {req.lastChangedBy} at{' '}
                                {new Date(req.lastChangedAt).toLocaleTimeString()}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`readback-yes-${req.id}`}
                              aria-label={`Confirm ${req.value}`}
                              onClick={() => void handleReadbackDecision(req.id, 'yes')}
                              className="rounded-lg bg-[#d4ff00] px-2.5 py-1 text-[11px] font-bold text-[#120324] hover:brightness-110"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              data-testid={`readback-no-${req.id}`}
                              aria-label={`Reject ${req.value}`}
                              onClick={() => void handleReadbackDecision(req.id, 'no')}
                              className="rounded-lg border border-[#2e3b4e] bg-[#1f083b] px-2.5 py-1 text-[11px] font-semibold text-[#f4f6f9] hover:border-[#d4ff00]/60"
                            >
                              No
                            </button>
                            <button
                              type="button"
                              data-testid={`readback-change-${req.id}`}
                              aria-label={`Change ${req.value}`}
                              onClick={() => void handleReadbackDecision(req.id, 'change')}
                              className="rounded-lg border border-[#3d0b63] bg-[#3d0b63] px-2.5 py-1 text-[11px] font-semibold text-[#f4f6f9] hover:border-[#d4ff00]/60"
                            >
                              Change
                            </button>
                          </div>
                        </div>

                        {readbackOpenId === req.id && (
                          <div className="mt-2.5 flex gap-2 border-t border-[#2e3b4e]/60 pt-2.5">
                            <input
                              type="text"
                              value={readbackDraft}
                              onChange={(e) => setReadbackDraft(e.target.value)}
                              data-testid={`readback-input-${req.id}`}
                              placeholder="Type what should be changed or clarified…"
                              className="flex-1 rounded-lg border border-[#2e3b4e] bg-[#1f083b] px-2.5 py-1.5 text-xs text-[#f4f6f9] focus:border-[#d4ff00] focus:outline-none"
                            />
                            <button
                              type="button"
                              data-testid={`readback-save-${req.id}`}
                              onClick={() =>
                                void handleReadbackDecision(req.id, 'change', readbackDraft)
                              }
                              className="btn-premium rounded-lg px-3 py-1.5 text-xs"
                            >
                              Save
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                {openQuestions.length > 0 && (
                  <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-5">
                    <h3 className="text-sm font-semibold text-white">
                      2. Answer quick follow-up questions (optional)
                    </h3>
                    <div className="mt-4 space-y-4">
                      {openQuestions.map((req) => (
                        <div
                          key={req.id}
                          className="rounded-xl border border-white/10 bg-black/35 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium text-white">
                              {req.clarificationQuestion ?? req.value}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleToggleDefer(req.id)}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                req.deferred
                                  ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                                  : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              {req.deferred ? 'Deferred ✓' : 'Decide later'}
                            </button>
                          </div>
                          {!req.deferred && (
                            <input
                              type="text"
                              value={answers[req.id] ?? ''}
                              onChange={(e) =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              placeholder="Type your answer…"
                              className="mt-3 w-full rounded-lg border border-[#2e3b4e] bg-[#120324] px-3 py-2 text-sm text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00]/65 focus:outline-none"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3 pb-4">
                  <button
                    type="button"
                    onClick={() => setRequestOpen(false)}
                    className="rounded-xl border border-white/15 bg-white/[0.05] px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSendOfficialRequest}
                    className="rounded-xl bg-[#d4ff00] px-6 py-2.5 text-sm font-bold text-[#120324] transition hover:brightness-110"
                  >
                    Send Updated Brief to {activeThread.freelancerName} →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
