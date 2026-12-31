import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Starfield } from '../components/Starfield.tsx';
import {
  INITIAL_CLIENT_THREADS,
  INITIAL_FREELANCER_THREADS,
  type ConversationMessage,
  type ConversationRole,
  type ConversationThread,
  type MessageKind,
} from '../mocks/conversations.ts';

function stageBadge(stage: ConversationThread['stage']) {
  if (stage === 'executing') {
    return 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200';
  }
  if (stage === 'review') {
    return 'border-amber-400/30 bg-amber-500/15 text-amber-200';
  }
  return 'border-cyan-400/30 bg-cyan-500/15 text-cyan-200';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [role, setRole] = useState<ConversationRole>('freelancer');
  const [freelancerThreads, setFreelancerThreads] = useState<ConversationThread[]>(
    INITIAL_FREELANCER_THREADS,
  );
  const [clientThreads, setClientThreads] = useState<ConversationThread[]>(
    INITIAL_CLIENT_THREADS,
  );
  const [activeId, setActiveId] = useState<string>(INITIAL_FREELANCER_THREADS[0].id);
  const [search, setSearch] = useState('');
  const [composerKind, setComposerKind] = useState<MessageKind>('chat');
  const [draft, setDraft] = useState('');
  const [analysing, setAnalysing] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  const threads = role === 'freelancer' ? freelancerThreads : clientThreads;
  const setThreads =
    role === 'freelancer' ? setFreelancerThreads : setClientThreads;

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.counterparty.toLowerCase().includes(q),
    );
  }, [threads, search]);

  const activeThread =
    threads.find((t) => t.id === activeId) ?? threads[0] ?? null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, activeThread?.id]);

  function switchRole(next: ConversationRole) {
    setRole(next);
    const nextList =
      next === 'freelancer' ? freelancerThreads : clientThreads;
    setActiveId(nextList[0]?.id ?? '');
    setSearch('');
  }

  function handleSelectThread(id: string) {
    setActiveId(id);
    setThreads((prev) =>
      prev.map((t) => (t.id === id ? { ...t, unread: 0 } : t)),
    );
  }

  function handleNewConversation() {
    const id = `conv-${Date.now()}`;
    const newThread: ConversationThread = {
      id,
      title:
        role === 'freelancer'
          ? 'New Client Project'
          : 'New Freelancer Inquiry',
      counterparty:
        role === 'freelancer' ? 'New Client' : 'New Freelancer',
      avatarInitials: role === 'freelancer' ? 'NC' : 'NF',
      avatarColor: 'from-pink-500 to-violet-500',
      stage: 'intake',
      progress: 0,
      unread: 0,
      token: role === 'freelancer' ? 'demo-workspace' : 'demo-intake',
      messages: [
        {
          id: `welcome-${id}`,
          sender: role === 'freelancer' ? 'freelancer' : 'client',
          kind: 'chat',
          text: 'Conversation started. Use "Chat" for normal messages or "Request" to send official scope to BriefReady AI.',
          timestamp: 'Just now',
        },
      ],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveId(id);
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
      sender: role,
      kind: composerKind,
      text: cleaned,
      timestamp,
    };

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
        // Offline / demo preview uses heuristic estimate
        const words = cleaned.split(/\s+/).length;
        aiSummary = {
          confirmed: Math.max(1, Math.min(4, Math.floor(words / 6))),
          unclear: /asap|soon|modern|nice/i.test(cleaned) ? 1 : 0,
          missing: /later|tbd|not sure/i.test(cleaned) ? 1 : 0,
        };
      } finally {
        newMessage.aiSummary = aiSummary;
        setAnalysing(false);
      }
    }

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, messages: [...t.messages, newMessage] }
          : t,
      ),
    );
    setDraft('');
  }

  return (
    <div className="relative flex h-screen flex-col overflow-hidden text-slate-100 antialiased">
      <Starfield />

      {/* Top Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#06050a]/75 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="flex items-center gap-3">
          <Link to="/" className="text-lg font-bold tracking-tight text-white">
            BriefReady
          </Link>
          <span className="hidden rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300 sm:inline">
            Conversations
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-white/15 bg-black/40 p-0.5">
            <button
              type="button"
              onClick={() => switchRole('freelancer')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                role === 'freelancer'
                  ? 'bg-pink-500/30 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Freelancer
            </button>
            <button
              type="button"
              onClick={() => switchRole('client')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                role === 'client'
                  ? 'bg-emerald-500/30 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Client
            </button>
          </div>
          <button
            type="button"
            onClick={handleNewConversation}
            className="rounded-xl bg-gradient-to-r from-pink-500 to-fuchsia-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
          >
            + New
          </button>
        </div>
      </header>

      {/* WhatsApp-Style Split Layout */}
      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar: All Projects / Freelancers */}
        <aside className="flex w-full max-w-[320px] shrink-0 flex-col border-r border-white/10 bg-black/35 backdrop-blur-xl">
          <div className="border-b border-white/10 p-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                role === 'freelancer'
                  ? 'Search projects or clients…'
                  : 'Search freelancers…'
              }
              className="w-full rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-pink-400/50 focus:outline-none"
            />
          </div>

          <ul className="flex-1 divide-y divide-white/[0.06] overflow-y-auto">
            {filteredThreads.map((thread) => {
              const last = thread.messages[thread.messages.length - 1];
              const selected = activeThread?.id === thread.id;
              return (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectThread(thread.id)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                      selected
                        ? 'bg-white/[0.09] ring-1 ring-inset ring-white/15'
                        : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${thread.avatarColor} text-xs font-bold text-white shadow-lg`}
                    >
                      {thread.avatarInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-white">
                          {thread.title}
                        </p>
                        {thread.unread > 0 && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-slate-950">
                            {thread.unread}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-slate-400">
                        {thread.counterparty}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-300/90">
                        {last?.kind === 'request' ? '[REQUEST] ' : ''}
                        {last?.text ?? 'No messages yet'}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${stageBadge(thread.stage)}`}
                        >
                          {thread.stage}
                        </span>
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                            style={{ width: `${thread.progress}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {thread.progress}%
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Right Pane: Active 2-Way Chat + Quick Brief Links */}
        <main className="flex min-w-0 flex-1 flex-col bg-black/15">
          {!activeThread ? (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-slate-400">
              Select a conversation to start chatting.
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#08060f]/60 px-4 py-3 backdrop-blur-xl sm:px-6">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${activeThread.avatarColor} text-xs font-bold text-white`}
                  >
                    {activeThread.avatarInitials}
                  </div>
                  <div>
                    <h1 className="text-sm font-bold text-white">
                      {activeThread.title}
                    </h1>
                    <p className="text-[11px] text-slate-400">
                      {activeThread.counterparty} · {activeThread.progress}% complete
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        role === 'freelancer'
                          ? `/workspace/${activeThread.token}`
                          : `/intake/${activeThread.token}`,
                      )
                    }
                    className="rounded-xl border border-pink-400/35 bg-pink-500/15 px-3 py-1.5 text-xs font-semibold text-pink-200 transition hover:bg-pink-500/25"
                  >
                    {role === 'freelancer'
                      ? 'Open Brief & Mind Map'
                      : 'Open Guided Questions'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/progress/demo-progress')}
                    className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                  >
                    Share Progress
                  </button>
                </div>
              </div>

              {/* Chat Thread */}
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
                {activeThread.messages.map((msg) => {
                  const isMine = msg.sender === role;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-2xl border px-4 py-3 text-sm leading-relaxed sm:max-w-[68%] ${
                          msg.kind === 'request'
                            ? 'border-amber-400/45 bg-gradient-to-br from-amber-500/15 to-pink-500/15 text-white shadow-[0_0_24px_rgba(251,191,36,0.12)]'
                            : isMine
                              ? 'border-pink-400/30 bg-pink-500/20 text-white'
                              : 'border-white/10 bg-white/[0.06] text-slate-100'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-3">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                            {msg.sender === 'freelancer' ? 'Freelancer' : 'Client'}
                          </span>
                          {msg.kind === 'request' && (
                            <span className="rounded-full border border-amber-300/40 bg-amber-400/20 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-200">
                              AI Request
                            </span>
                          )}
                        </div>
                        <p>{msg.text}</p>
                        {msg.aiSummary && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2 text-[10px] font-semibold">
                            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                              {msg.aiSummary.confirmed} Confirmed
                            </span>
                            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">
                              {msg.aiSummary.unclear} Unclear
                            </span>
                            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-rose-200">
                              {msg.aiSummary.missing} Missing
                            </span>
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

              {/* Dual-Mode Composer: Chat (0 AI) vs Request (triggers Gemini!) */}
              <form
                onSubmit={handleSend}
                className="border-t border-white/10 bg-[#08060f]/75 p-3 backdrop-blur-xl sm:p-4"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-black/40 p-1">
                    <button
                      type="button"
                      onClick={() => setComposerKind('chat')}
                      className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition ${
                        composerKind === 'chat'
                          ? 'bg-white/15 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Chat (Casual · 0 AI)
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerKind('request')}
                      className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition ${
                        composerKind === 'request'
                          ? 'bg-amber-500/30 text-amber-100 ring-1 ring-amber-400/50'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Request (Run AI Verify)
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {composerKind === 'chat'
                      ? 'Regular back-and-forth message — never touches brief scope.'
                      : 'Calls Gemini API to extract Confirmed / Unclear / Missing items.'}
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      composerKind === 'chat'
                        ? 'Type a normal message…'
                        : 'Type an official project requirement to analyse with AI…'
                    }
                    className="flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-pink-400/60 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || analysing}
                    className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 ${
                      composerKind === 'request'
                        ? 'bg-gradient-to-r from-amber-500 to-pink-500'
                        : 'bg-gradient-to-r from-pink-500 to-fuchsia-500'
                    }`}
                  >
                    {analysing ? 'Analysing…' : composerKind === 'request' ? 'Send Request' : 'Send'}
                  </button>
                </div>
              </form>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
