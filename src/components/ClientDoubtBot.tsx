import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session } from '../../shared/types.ts';

export type AssistantRole = 'freelancer' | 'client' | 'visitor';

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  tag?: 'local' | 'ai' | 'guardrail';
}

const OFF_TOPIC_REFUSAL =
  'I can only help with BriefReady — navigating the app, managing briefs, communicating with clients or freelancers (like email or follow-ups), deadlines, scope changes, and progress tracking. I cannot answer unrelated topics like math, weather, news, or trivia.';

function isClearlyOffTopic(question: string): boolean {
  const q = question.toLowerCase();
  if (
    /\b(solve|calculate|integrate|differentiate|algebra|equation|theorem|factorial|square root)\b/.test(
      q,
    )
  ) {
    return true;
  }
  if (/^\s*[\d\s+\-*/^()=.%]+\??\s*$/.test(q)) {
    return true;
  }
  if (
    /\b(weather|temperature|forecast|rain today|breaking news|latest news|stock price|crypto price|bitcoin|cricket|football|soccer|nba|fifa|movie|song|lyrics|recipe|cook|joke|riddle|poem|horoscope|president|election|capital of|who won)\b/.test(
      q,
    )
  ) {
    return true;
  }
  return false;
}

function matchLocalAnswer(
  question: string,
  session: Session | null | undefined,
  role: AssistantRole,
): string | null {
  const q = question.toLowerCase();
  const reqs = session?.requirements ?? [];
  const confirmed = reqs.filter((r) => r.status === 'CONFIRMED');
  const unclear = reqs.filter((r) => r.status === 'UNCLEAR');
  const missing = reqs.filter((r) => r.status === 'MISSING');
  const tasks = session?.tasks ?? [];
  const doneTasks = tasks.filter((t) => t.state === 'done').length;

  // Navigation & onboarding
  if (
    /\b(navigate|where is|how do i use|getting started|new here|first time|how to start|lost|guide|tour)\b/.test(
      q,
    )
  ) {
    if (role === 'client') {
      return 'Quick guide for Clients:\n• Open your invite link from your freelancer to start chatting on /client.\n• Use normal Chat for casual messages.\n• Click "+ Put a Request" when sending official project details so AI can check what is clear vs missing.\n• Use the Progress link to track updates anytime.';
    }
    return 'Quick guide for Freelancers:\n• Start on /dashboard to view all clients (toggle between Cards and Rows).\n• Click "+ New Client" and copy their private invite link.\n• Click any client to open Chat, Edit Details, Brief & Mind Map (/workspace/:token), or Share Progress (/progress/:token).';
  }

  // Contacting client / freelancer
  if (
    /\b(contact|reach|email|whatsapp|phone|call|unresponsive|not replying|no reply|ghost|follow up|follow-up)\b/.test(
      q,
    )
  ) {
    const askingAboutFreelancer = /\bfreelancer\b/.test(q);
    const askingAboutClient = /\bclient\b/.test(q);
    const targetIsFreelancer = askingAboutFreelancer
      ? true
      : askingAboutClient
        ? false
        : role === 'client';

    if (targetIsFreelancer) {
      return 'You can message your freelancer directly inside BriefReady using the invite link they shared (/client). If they aren’t replying in chat, try reaching out via the email, WhatsApp, or phone number they used when sending your invite link — and keep final scope approvals inside BriefReady so every requirement stays backed by an exact quote.';
    }

    return 'If your client isn’t replying in BriefReady chat, try reaching out via email, WhatsApp, or a quick scheduled call — and paste your BriefReady invite or progress link into that message. Keep final scope approvals inside BriefReady so every requirement stays backed by an exact quote.';
  }

  // Decide later
  if (q.includes('decide later') || q.includes('defer') || q.includes('not sure') || q.includes('skip')) {
    return 'Clicking "Decide later" lets you skip any question you are not ready to answer yet without blocking the project or letting AI guess. It stays marked as pending until confirmed.';
  }

  // Chat vs Request
  if (/\b(chat vs request|put a request|normal chat|official request|token|billing|api key)\b/.test(q)) {
    return 'Normal "Chat" is for everyday messages and uses zero AI tokens. Use "Request" (or "+ Put a Request" for clients) only for official project requirements that should be verified by AI.';
  }

  // Proof or Ask rule
  if (/\b(proof or ask|exact quote|invent|hallucinat|verified|how does ai)\b/.test(q)) {
    return 'BriefReady follows "Proof or Ask": no requirement is marked CONFIRMED unless both the AI and a deterministic checker verify an exact quote from a client message. Vague items stay UNCLEAR or MISSING.';
  }

  // Scope changes / Phase 2 / Lock v1
  if (/\b(phase 2|scope creep|freeze|lock|brief v1|change|extra|add more|price|cost)\b/.test(q)) {
    return 'New ideas added after Brief v1 is locked are logged as Phase 2 scope changes so the original timeline and price stay protected. Your freelancer can send a separate estimate for any additions.';
  }

  // Sharing links
  if (/\b(share|progress link|invite link|send link|copy link)\b/.test(q)) {
    return 'Open any client on /dashboard and click "Copy Link" for their private chat link (/client?invite=...), or "Share Progress" for the read-only progress page (/progress/:token).';
  }

  // Session-specific instant answers (when inside Workspace or Intake)
  if (session) {
    if (q.includes('deadline') || q.includes('when') || q.includes('launch') || q.includes('timeline')) {
      const deadlineReq = reqs.find((r) => r.category === 'deadline');
      if (deadlineReq) {
        return `Deadline status (${deadlineReq.status}): ${deadlineReq.value}${deadlineReq.clarificationQuestion ? ` — ${deadlineReq.clarificationQuestion}` : ''}`;
      }
      return 'No exact launch date is confirmed yet. Confirming a target date in the brief helps plan realistic milestones.';
    }

    if (q.includes('progress') || q.includes('status') || q.includes('done') || q.includes('task')) {
      const pct = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;
      return `Project progress is ${pct}% (${doneTasks} of ${tasks.length} tasks done). Open the Progress tab or Share Progress link to see every task live.`;
    }

    if (q.includes('missing') || q.includes('pending') || q.includes('left') || q.includes('unclear')) {
      const open = [...missing, ...unclear];
      if (open.length === 0) {
        return 'Everything looks clear — there are no missing or unclear items left.';
      }
      return `There are ${open.length} open item(s):\n${open
        .slice(0, 4)
        .map((r) => `• [${r.status}] ${r.clarificationQuestion ?? r.value}`)
        .join('\n')}`;
    }

    if (q.includes('confirm') || q.includes('included') || q.includes('scope')) {
      if (confirmed.length === 0) {
        return 'No requirements are confirmed yet. Once official requirements are verified with exact quotes, they appear here.';
      }
      return `Confirmed in scope (${confirmed.length}):\n${confirmed.map((r) => `• ${r.value}`).join('\n')}`;
    }
  }

  // Simple greetings
  if (/^\s*(hi|hello|hey|help|yo|hola|namaste)[!.?\s]*$/.test(q)) {
    return role === 'client'
      ? 'Hi! Ask me how to send a Request, contact your freelancer, answer questions, use "Decide later", or check project progress.'
      : 'Hi! Ask me how to navigate /dashboard, add clients, copy invite links, contact unresponsive clients, lock Brief v1, or use the Mind Map.';
  }

  return null;
}

const FREELANCER_SUGGESTIONS = [
  'How do I navigate the dashboard?',
  'Client isn’t replying — how to contact?',
  'Chat vs Request difference?',
  'How does Brief v1 lock work?',
];

const CLIENT_SUGGESTIONS = [
  'How do I send a Request?',
  'How should I contact my freelancer?',
  'How does "Decide later" work?',
  'How do I track progress?',
];

export function ClientDoubtBot({
  session = null,
  token,
  role = 'visitor',
}: {
  session?: Session | null;
  token?: string;
  role?: AssistantRole;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text:
        role === 'client'
          ? 'Hi! I’m the BriefReady Assistant. Ask me anything about sending requests, contacting your freelancer, deadlines, or tracking progress.'
          : 'Hi! I’m the BriefReady Assistant. Ask me how to navigate the app, manage clients, contact unresponsive clients, or use BriefReady features.',
      tag: 'local',
    },
  ]);

  const msgCounterRef = useRef(0);
  const responseCacheRef = useRef<Map<string, string>>(new Map());
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = role === 'client' ? CLIENT_SUGGESTIONS : FREELANCER_SUGGESTIONS;

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [messages, open, thinking]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  async function sendQuestion(text: string) {
    const cleaned = text.trim();
    if (!cleaned || thinking) return;

    msgCounterRef.current += 1;
    setMessages((prev) => [
      ...prev,
      { id: `u-${msgCounterRef.current}`, sender: 'user', text: cleaned },
    ]);
    setInput('');

    // 1) Client-side off-topic guardrail (0 API tokens!)
    if (isClearlyOffTopic(cleaned)) {
      msgCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${msgCounterRef.current}`,
          sender: 'bot',
          text: OFF_TOPIC_REFUSAL,
          tag: 'guardrail',
        },
      ]);
      return;
    }

    // 2) Instant built-in FAQ & session-aware answer (0 API tokens!)
    const localReply = matchLocalAnswer(cleaned, session, role);
    if (localReply) {
      msgCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${msgCounterRef.current}`,
          sender: 'bot',
          text: localReply,
          tag: 'local',
        },
      ]);
      return;
    }

    // 3) In-session cache check (0 API tokens!)
    const cacheKey = `${role}:${token ?? 'global'}:${cleaned.toLowerCase()}`;
    const cached = responseCacheRef.current.get(cacheKey);
    if (cached) {
      msgCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        { id: `b-${msgCounterRef.current}`, sender: 'bot', text: cached, tag: 'local' },
      ]);
      return;
    }

    // 4) Only call /api/faq when we have a real (non-demo) session token;
    //    on 429/quota/503 or without a token, cleanly return the local rule-based fallback.
    let reply: string | null = null;
    let tag: ChatMsg['tag'] = 'ai';

    const hasLiveToken =
      Boolean(token) && token !== 'demo-intake' && token !== 'demo-workspace';

    if (hasLiveToken) {
      setThinking(true);
      try {
        const res = await fetch('/api/faq', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            token,
            question: cleaned.slice(0, 500),
            role,
            requirements: session?.requirements?.slice(0, 15).map((r) => ({
              category: r.category,
              value: r.value,
              status: r.status,
              exactQuote: r.exactQuote,
              clarificationQuestion: r.clarificationQuestion,
              deferred: r.deferred,
            })),
            tasks: session?.tasks?.slice(0, 15).map((t) => ({
              title: t.title,
              state: t.state,
            })),
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as { answer?: string; source?: string };
          if (data.answer) {
            reply = data.answer;
            if (data.source === 'guardrail') tag = 'guardrail';
            else if (data.source === 'faq-local' || data.source === 'cache') tag = 'local';
            else tag = 'ai';
            responseCacheRef.current.set(cacheKey, reply);
          }
        }
        // On 429 / quota / 5xx, fall through to local rule-based fallback below.
      } catch {
        // Offline / network fallback below
      }
    }

    if (!reply) {
      reply =
        matchLocalAnswer(cleaned, session, role) ??
        (role === 'client'
          ? 'I can only help with BriefReady topics — try asking how to send a Request, contact your freelancer (via chat, email, or WhatsApp), answer questions, or track progress.'
          : 'I can only help with BriefReady topics — try asking how to navigate /dashboard, add clients, contact unresponsive clients (via email or WhatsApp), share links, or lock Brief v1.');
      tag = 'local';
    }

    msgCounterRef.current += 1;
    setMessages((prev) => [
      ...prev,
      { id: `b-${msgCounterRef.current}`, sender: 'bot', text: reply!, tag },
    ]);
    setThinking(false);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end">
      {open && (
        <div className="glass-panel-premium mb-3 flex h-[440px] w-[330px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#09070e]/95 shadow-2xl backdrop-blur-xl sm:w-[375px]">
          <div className="flex items-center justify-between border-b border-white/10 bg-black/30 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#64e9f5] shadow-[0_0_10px_rgba(100,233,245,0.9)]" />
              <div>
                <p className="font-display text-xs font-bold text-[#f5f5f7]">
                  BriefReady Help Assistant
                </p>
                <p className="text-[10px] text-[#a5a0ae]">
                  App guide · Briefs · Client &amp; Freelancer help
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setMessages((prev) => (prev.length > 0 ? [prev[0]] : []))
                }
                className="rounded-lg px-2 py-1 text-[10px] text-slate-400 hover:bg-white/10 hover:text-white"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Assistant"
                className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[88%] whitespace-pre-line rounded-xl px-3 py-2 leading-relaxed ${
                  m.sender === 'user'
                    ? 'ml-auto border border-[#a855f7]/40 bg-[#7828c8]/30 text-[#f5f5f7]'
                    : m.tag === 'guardrail'
                      ? 'border border-amber-400/30 bg-amber-500/10 text-amber-100'
                      : 'border border-white/10 bg-[#09070e]/90 text-[#f5f5f7]'
                }`}
              >
                {m.text}
                {m.sender === 'bot' && m.tag && (
                  <p className="mt-1 text-[9px] uppercase tracking-wider text-slate-500">
                    {m.tag === 'guardrail'
                      ? 'BriefReady topics only · 0 API tokens'
                      : m.tag === 'local'
                        ? 'Instant answer · 0 API tokens'
                        : 'BriefReady AI'}
                  </p>
                )}
              </div>
            ))}
            {thinking && (
              <div className="max-w-[60%] rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-slate-400">
                Thinking…
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 px-3 py-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void sendQuestion(s)}
                disabled={thinking}
                className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-[#64e9f5] transition hover:border-[#64e9f5]/40 hover:bg-[#64e9f5]/10 disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-white/10 bg-black/30 p-2.5"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about BriefReady, clients, or briefs…"
              className="flex-1 rounded-xl border border-white/10 bg-[#040206]/80 px-3 py-1.5 text-xs text-[#f5f5f7] placeholder:text-[#716b7a] focus:border-[#64e9f5]/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={thinking || !input.trim()}
              className="btn-premium rounded-xl px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Ask
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="btn-premium inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
      >
        <span className="h-2 w-2 rounded-full bg-[#64e9f5]" />
        {open ? 'Close Help' : 'Need Help?'}
      </button>
    </div>
  );
}
