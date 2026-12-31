import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session } from '../../shared/types.ts';

interface ChatMsg {
  id: string;
  sender: 'bot' | 'user';
  text: string;
}

function generateSmartReply(question: string, session: Session | null): string {
  const q = question.toLowerCase();
  const reqs = session?.requirements ?? [];
  const confirmed = reqs.filter((r) => r.status === 'CONFIRMED');
  const unclear = reqs.filter((r) => r.status === 'UNCLEAR');
  const missing = reqs.filter((r) => r.status === 'MISSING');
  const tasks = session?.tasks ?? [];
  const doneTasks = tasks.filter((t) => t.state === 'done').length;

  // Check specific intents before generic "scope" or "confirm"
  if (q.includes('decide later') || q.includes('defer') || q.includes('not sure')) {
    return 'Clicking "Decide later" lets you skip any question you are not ready to answer yet without blocking the project. It stays marked as pending so nothing is guessed.';
  }

  if (q.includes('time') || q.includes('deadline') || q.includes('when') || q.includes('launch')) {
    const deadlineReq = reqs.find((r) => r.category === 'deadline');
    if (deadlineReq) {
      return `Current deadline status (${deadlineReq.status}): ${deadlineReq.value}${deadlineReq.clarificationQuestion ? ` — ${deadlineReq.clarificationQuestion}` : ''}`;
    }
    return 'No exact launch date has been confirmed yet. Sharing a target date in the ranked questions helps your freelancer plan milestones.';
  }

  if (q.includes('progress') || q.includes('status') || q.includes('done') || q.includes('task')) {
    const pct = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;
    return `Project progress is ${pct}% (${doneTasks} of ${tasks.length} tasks completed). You can also switch to the "Project progress" tab at the top to see every task live.`;
  }

  if (q.includes('change') || q.includes('add') || q.includes('extra') || q.includes('price') || q.includes('cost')) {
    return 'New ideas added after Brief v1 is frozen are logged as Phase 2 scope changes so your original timeline and budget stay protected. Your freelancer can share a separate estimate for any new additions.';
  }

  if (q.includes('missing') || q.includes('need') || q.includes('pending') || q.includes('left') || q.includes('unclear')) {
    const open = [...missing, ...unclear];
    if (open.length === 0) {
      return 'Everything is clear! There are no missing or unclear items left.';
    }
    return `There are ${open.length} open item(s) that still need your input:\n${open
      .slice(0, 4)
      .map((r) => `• [${r.status}] ${r.clarificationQuestion ?? r.value}`)
      .join('\n')}`;
  }

  if (q.includes('confirm') || q.includes('clear') || q.includes('included') || q.includes('scope')) {
    if (confirmed.length === 0) {
      return 'No requirements are confirmed yet. Once you answer the ranked questions, confirmed items will be locked into the project scope.';
    }
    return `Here is what is currently CONFIRMED (${confirmed.length} items):\n${confirmed.map((r) => `• ${r.value}`).join('\n')}`;
  }

  return `I'm your BriefReady AI Assistant. Based on your current brief (${confirmed.length} confirmed, ${unclear.length} unclear, ${missing.length} missing), I can explain what's in scope, list missing details, check task progress (${doneTasks}/${tasks.length} done), or clarify how changes work. What would you like to check?`;
}

const SUGGESTIONS = [
  'What is confirmed in my scope?',
  'What details are still missing?',
  'How does "Decide later" work?',
  'What is the current progress?',
];

export function ClientDoubtBot({ session }: { session: Session | null }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Hi! I am your BriefReady AI Assistant. Ask me any doubt about your project scope, missing details, timeline, or progress.',
    },
  ]);

  const msgCounterRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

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
    const uId = `u-${msgCounterRef.current}`;
    msgCounterRef.current += 1;
    const bId = `b-${msgCounterRef.current}`;

    setMessages((prev) => [
      ...prev,
      { id: uId, sender: 'user', text: cleaned },
      { id: bId, sender: 'bot', text: 'Thinking…' },
    ]);
    setInput('');
    setThinking(true);

    let replyText = generateSmartReply(cleaned, session);
    try {
      const res = await fetch('/api/faq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: cleaned,
          requirements: session?.requirements ?? [],
          tasks: session?.tasks ?? [],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { answer?: string };
        if (data.answer && data.answer.trim().length > 0) {
          replyText = data.answer.trim();
        }
      }
    } catch {
      // Offline / local Vite dev fallback uses deterministic generateSmartReply
    } finally {
      setMessages((prev) =>
        prev.map((m) => (m.id === bId ? { ...m, text: replyText } : m)),
      );
      setThinking(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendQuestion(input);
  }

  return (
    <div className="fixed bottom-5 left-5 z-40">
      {open && (
        <div className="glass-card mb-3 flex h-[430px] w-[330px] flex-col overflow-hidden rounded-2xl border border-pink-500/35 shadow-2xl sm:w-[370px]">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              <div>
                <p className="text-xs font-bold text-white">
                  BriefReady AI Assistant
                </p>
                <p className="text-[10px] text-slate-400">
                  Instant scope &amp; doubt solver
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI Assistant"
              className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[88%] whitespace-pre-line rounded-xl px-3 py-2 leading-relaxed ${
                  m.sender === 'user'
                    ? 'ml-auto border border-pink-500/40 bg-pink-500/20 text-white'
                    : 'border border-white/10 bg-black/40 text-slate-200'
                }`}
              >
                {m.text}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 px-3 py-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => sendQuestion(s)}
                className="shrink-0 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[10px] font-medium text-pink-200 hover:bg-pink-500/20"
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
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask any doubt…"
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
            />
            <button
              type="submit"
              className="btn-premium rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
            >
              Ask
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="btn-premium inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-300" />
        {open ? 'Close AI Help' : 'Ask AI Assistant'}
      </button>
    </div>
  );
}
