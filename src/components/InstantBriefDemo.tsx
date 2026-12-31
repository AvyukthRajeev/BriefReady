import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Requirement } from '../../shared/types.ts';
import precomputedSamples from '../mocks/precomputedSamples.json';

interface DeliverableItem {
  id: string;
  title: string;
  done: boolean;
}

interface BriefOutputState {
  originalRequest: string;
  requirements: Requirement[];
  deliverables: DeliverableItem[];
  sourceLabel:
    | 'Sample (pre-computed — no AI call)'
    | 'Live Gemini AI (Proof-or-Ask Verified)';
}

const DRAFT_STORAGE_KEY = 'briefready_instant_demo_draft_v1';
const MAX_CHARS = 8000;
const VAGUE_WORDS_RE =
  /\b(modern|clean|minimal|sleek|simple|nice|cool|luxury|professional|asap|soon|quickly|fast|maybe|not sure|depends|later|sometime)\b/gi;

function findVagueWords(text: string): string[] {
  const matches = text.match(VAGUE_WORDS_RE) ?? [];
  return Array.from(new Set(matches.map((m) => m.toLowerCase())));
}

function renderOriginalWithQuotes(text: string, requirements: Requirement[]) {
  const quotes = requirements
    .filter((r) => r.exactQuote && r.exactQuote.length >= 4 && r.status !== 'MISSING')
    .map((r) => r.exactQuote!)
    .sort((a, b) => b.length - a.length);

  if (quotes.length === 0) return text;
  const escaped = quotes.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(re);

  return parts.map((part, idx) =>
    quotes.some((q) => q.toLowerCase() === part.toLowerCase()) ? (
      <mark
        key={idx}
        className="rounded bg-[#d4ff00]/20 px-1 py-0.5 font-medium text-[#d4ff00]"
      >
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function InstantBriefDemo() {
  const navigate = useNavigate();
  const [input, setInput] = useState<string>(() => {
    try {
      return localStorage.getItem(DRAFT_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [brief, setBrief] = useState<BriefOutputState | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);
  const [copyFallbackText, setCopyFallbackText] = useState<string | null>(null);
  const fallbackRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, input);
    } catch {
      // Ignore storage quota errors
    }
  }, [input]);

  function loadSample(key: 'ecommerce' | 'saas') {
    const sample = precomputedSamples[key];
    setStatusMessage(null);
    setEditing(false);
    setCopyFallbackText(null);
    setInput(sample.originalRequest);
    const reqs = sample.requirements as Requirement[];
    const confirmedDeliverables: DeliverableItem[] = reqs
      .filter((r) => r.status === 'CONFIRMED')
      .map((r, idx) => ({
        id: `sample-del-${idx}-${r.id}`,
        title: r.value,
        done: false,
      }));
    setBrief({
      originalRequest: sample.originalRequest,
      requirements: reqs,
      deliverables: confirmedDeliverables,
      sourceLabel: 'Sample (pre-computed — no AI call)',
    });
  }

  async function handleGenerate() {
    const trimmed = input.trim();
    if (!trimmed) {
      setStatusMessage('Please enter a project request before analysing.');
      return;
    }
    if (input.length > MAX_CHARS) {
      setStatusMessage(
        `Request exceeds the ${MAX_CHARS.toLocaleString()}-character limit (${input.length.toLocaleString()} chars). Please shorten it.`,
      );
      return;
    }

    setLoading(true);
    setStatusMessage(null);
    setEditing(false);
    setCopyFallbackText(null);

    try {
      const res = await fetch('/api/analyse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'demo-intake', text: trimmed }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          session?: { requirements?: Requirement[] };
        };
        const reqs = data.session?.requirements ?? [];
        const deliverables: DeliverableItem[] = reqs
          .filter((r) => r.status === 'CONFIRMED')
          .map((r, idx) => ({
            id: `del-${idx}-${r.id}`,
            title: r.value,
            done: false,
          }));

        setBrief({
          originalRequest: trimmed,
          requirements: reqs,
          deliverables,
          sourceLabel: 'Live Gemini AI (Proof-or-Ask Verified)',
        });
        setLoading(false);
        return;
      }

      const errData = (await res.json().catch(() => null)) as {
        error?: string;
        resetAt?: string;
      } | null;
      const resetHint = errData?.resetAt
        ? ` Retry after ${new Date(errData.resetAt).toLocaleTimeString()}.`
        : '';
      setStatusMessage(
        errData?.error
          ? `${errData.error}${resetHint}`
          : 'Live AI unavailable or rate limit reached. Please retry shortly.',
      );
    } catch {
      setStatusMessage('Could not reach /api/analyse right now. Check connection and retry.');
    } finally {
      setLoading(false);
    }
  }

  function openSixtySecondDemo() {
    let visitorId = '';
    try {
      visitorId = localStorage.getItem('briefready_visitor_demo_id') || '';
      if (!visitorId) {
        visitorId = Math.random().toString(36).slice(2, 10);
        localStorage.setItem('briefready_visitor_demo_id', visitorId);
      }
    } catch {
      visitorId = 'guest';
    }
    navigate(`/workspace/demo-workspace-${visitorId}`);
  }

  function handleUpdateRequirementValue(id: string, nextValue: string) {
    setBrief((prev) =>
      prev
        ? {
            ...prev,
            requirements: prev.requirements.map((r) =>
              r.id === id ? { ...r, value: nextValue } : r,
            ),
            deliverables: prev.deliverables.map((d) =>
              d.id.endsWith(`-${id}`) ? { ...d, title: nextValue } : d,
            ),
          }
        : prev,
    );
  }

  function handleToggleDeliverable(id: string) {
    setBrief((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.map((d) =>
              d.id === id ? { ...d, done: !d.done } : d,
            ),
          }
        : prev,
    );
  }

  const confirmed = useMemo(
    () => brief?.requirements.filter((r) => r.status === 'CONFIRMED') ?? [],
    [brief],
  );
  const unclear = useMemo(
    () =>
      brief?.requirements.filter(
        (r) =>
          r.status === 'UNCLEAR' ||
          r.status === 'UNVERIFIED' ||
          r.status === 'CLARIFIED_PENDING_REVIEW',
      ) ?? [],
    [brief],
  );
  const missing = useMemo(
    () => brief?.requirements.filter((r) => r.status === 'MISSING') ?? [],
    [brief],
  );
  const vagueWords = useMemo(
    () => (brief ? findVagueWords(brief.originalRequest) : []),
    [brief],
  );
  const prioritisedQuestions = useMemo(() => {
    if (!brief) return [];
    const rank = (r: Requirement): number => {
      if (r.status === 'MISSING') return 0;
      if (r.contradictions && r.contradictions.length > 0) return 1;
      if (r.status === 'UNCLEAR') return 2;
      return 3;
    };
    return brief.requirements
      .filter((r) => r.clarificationQuestion && r.status !== 'CONFIRMED')
      .sort((a, b) => rank(a) - rank(b));
  }, [brief]);

  async function copyWithFallback(text: string, type: 'brief' | 'questions') {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'brief') {
        setCopiedBrief(true);
        window.setTimeout(() => setCopiedBrief(false), 2000);
      } else {
        setCopiedQuestions(true);
        window.setTimeout(() => setCopiedQuestions(false), 2000);
      }
      setCopyFallbackText(null);
    } catch {
      setCopyFallbackText(text);
      window.setTimeout(() => fallbackRef.current?.select(), 50);
    }
  }

  function formatBriefMarkdown(current: BriefOutputState): string {
    return [
      '# BriefReady Project Brief',
      '',
      '## Original Request Quoted',
      `> ${current.originalRequest}`,
      '',
      '## Confirmed Requirements',
      ...(confirmed.length
        ? confirmed.map((r) => `- ${r.value} (Quote: "${r.exactQuote ?? ''}")`)
        : ['- To be confirmed']),
      '',
      '## Unresolved / Pending Clarification',
      ...(unclear.length
        ? unclear.map((r) => `- ${r.value} (To be confirmed)`)
        : ['- None']),
      ...(missing.length
        ? missing.map((r) => `- ${r.value} (To be confirmed)`)
        : []),
      '',
      '## Deliverables Checklist (Confirmed Scope Only)',
      ...(current.deliverables.length
        ? current.deliverables.map((d) => `- [${d.done ? 'x' : ' '}] ${d.title}`)
        : ['- To be confirmed']),
      '',
      '## Prioritised Client Questions',
      ...(prioritisedQuestions.length
        ? prioritisedQuestions.map(
            (r, i) => `${i + 1}. [${r.status}] ${r.clarificationQuestion}`,
          )
        : ['- None']),
    ].join('\n');
  }

  function formatQuestionsText(): string {
    if (prioritisedQuestions.length === 0) return 'No open questions.';
    return prioritisedQuestions
      .map((r, i) => `${i + 1}. [${r.status}] ${r.clarificationQuestion}`)
      .join('\n');
  }

  return (
    <section
      id="instant-demo"
      data-testid="instant-brief-demo"
      className="col-span-12 w-full text-left"
    >
      <div className="glass-card rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#f4f6f9] sm:text-xl">
              Paste a client request — get a verified brief
            </h2>
            <p className="mt-1 text-xs text-[#8e9bae]">
              Confirmed = explicitly stated and quoted. Unresolved details stay &ldquo;To be confirmed&rdquo;.
            </p>
          </div>
          <a
            href="#login-window"
            data-testid="sign-in-save-link"
            aria-label="Sign in to save history"
            className="btn-glass rounded-xl px-3.5 py-2 text-xs font-semibold"
          >
            Sign in to save history
          </a>
        </div>

        {/* Input Box + Actions FIRST */}
        <div className="mt-4 space-y-3">
          <label htmlFor="instant-brief-input" className="sr-only">
            Client project request
          </label>
          <textarea
            id="instant-brief-input"
            data-testid="instant-brief-input"
            aria-label="Client project request"
            rows={4}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (statusMessage) setStatusMessage(null);
            }}
            placeholder='Paste a client message (e.g., "Build a modern website quickly" or "I need 5 pages. Actually make it 8 pages.")...'
            className="w-full rounded-2xl border border-[#2e3b4e] bg-[#120324] px-4 py-3 text-sm text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-testid="generate-brief-btn"
                aria-label="Analyse Brief"
                onClick={() => void handleGenerate()}
                disabled={loading}
                className="btn-premium rounded-xl px-5 py-2.5 text-sm disabled:opacity-50"
              >
                {loading ? 'Analysing…' : 'Analyse Brief'}
              </button>
              <button
                type="button"
                data-testid="sixty-second-demo-btn"
                aria-label="60-second demo"
                onClick={openSixtySecondDemo}
                className="btn-glass rounded-xl px-4 py-2.5 text-xs font-semibold text-[#d4ff00]"
              >
                60-second demo &rarr;
              </button>
            </div>

            <span
              className={`font-mono text-[11px] ${
                input.length > MAX_CHARS ? 'text-rose-400 font-semibold' : 'text-[#8e9bae]'
              }`}
            >
              {input.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#8e9bae]">Samples (pre-computed):</span>
            <button
              type="button"
              data-testid="sample-ecommerce-btn"
              aria-label="Sample: Vague E-commerce Request"
              onClick={() => loadSample('ecommerce')}
              className="btn-violet rounded-lg px-3 py-1.5 text-[11px]"
            >
              Sample: E-commerce
            </button>
            <button
              type="button"
              data-testid="sample-saas-btn"
              aria-label="Sample: SaaS Dashboard Brief"
              onClick={() => loadSample('saas')}
              className="btn-violet rounded-lg px-3 py-1.5 text-[11px]"
            >
              Sample: SaaS Dashboard
            </button>
          </div>

          {statusMessage && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200"
            >
              <span>{statusMessage}</span>
              <button
                type="button"
                data-testid="fallback-sample-btn"
                onClick={() => loadSample('ecommerce')}
                className="rounded-lg border border-[#d4ff00]/50 bg-[#1f083b] px-2.5 py-1 text-[11px] font-semibold text-[#d4ff00] hover:bg-[#3d0b63]"
              >
                Load Sample (no AI call)
              </button>
            </div>
          )}
        </div>

        {/* Semantic Output */}
        {brief && (
          <div
            data-testid="brief-output"
            className="mt-6 space-y-5 rounded-2xl border border-[#3d0b63] bg-[#120324]/85 p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2e3b4e]/60 pb-3">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#d4ff00]">
                {brief.sourceLabel}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="edit-brief-btn"
                  aria-label={editing ? 'Done editing brief' : 'Edit brief'}
                  onClick={() => setEditing((v) => !v)}
                  className="btn-glass rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  {editing ? 'Done Editing' : 'Edit'}
                </button>
                <button
                  type="button"
                  data-testid="copy-brief-btn"
                  aria-label="Copy brief"
                  onClick={() => void copyWithFallback(formatBriefMarkdown(brief), 'brief')}
                  className="btn-premium rounded-lg px-3 py-1.5 text-xs"
                >
                  {copiedBrief ? 'Copied!' : 'Copy brief'}
                </button>
                <button
                  type="button"
                  data-testid="copy-questions-btn"
                  aria-label="Copy questions"
                  onClick={() => void copyWithFallback(formatQuestionsText(), 'questions')}
                  className="btn-glass rounded-lg px-3 py-1.5 text-xs font-semibold text-[#d4ff00]"
                >
                  {copiedQuestions ? 'Copied!' : 'Copy questions'}
                </button>
              </div>
            </div>

            {copyFallbackText && (
              <div>
                <p className="mb-1 text-xs text-[#8e9bae]">
                  Clipboard unavailable — press Ctrl+C to copy:
                </p>
                <textarea
                  ref={fallbackRef}
                  readOnly
                  rows={4}
                  value={copyFallbackText}
                  aria-label="Copy fallback text"
                  data-testid="copy-fallback-textarea"
                  className="w-full rounded-xl border border-[#2e3b4e] bg-[#1f083b] p-2.5 text-xs text-[#f4f6f9]"
                />
              </div>
            )}

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8e9bae]">
                Original Request with Quotes
              </h3>
              <blockquote className="mt-1.5 rounded-xl border-l-2 border-[#d4ff00] bg-[#1f083b]/70 px-4 py-2.5 text-sm text-[#f4f6f9]">
                {renderOriginalWithQuotes(brief.originalRequest, brief.requirements)}
              </blockquote>
              {vagueWords.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-[#8e9bae]">Vague words flagged:</span>
                  {vagueWords.map((w) => (
                    <span
                      key={w}
                      className="rounded-full border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-amber-200"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4ff00]">
                  Confirmed ({confirmed.length})
                </h3>
                <ul className="mt-2 space-y-2 text-xs">
                  {confirmed.length === 0 ? (
                    <li className="text-[#8e9bae]">To be confirmed</li>
                  ) : (
                    confirmed.map((r) => (
                      <li
                        key={r.id}
                        className="rounded-xl border border-[#d4ff00]/35 bg-[#1f083b] p-2.5 text-[#f4f6f9]"
                      >
                        {editing ? (
                          <input
                            type="text"
                            aria-label={`Edit requirement ${r.id}`}
                            value={r.value}
                            onChange={(e) => handleUpdateRequirementValue(r.id, e.target.value)}
                            className="w-full rounded border border-[#2e3b4e] bg-[#120324] px-2 py-1 text-xs text-[#f4f6f9]"
                          />
                        ) : (
                          <p className="font-medium">{r.value}</p>
                        )}
                        {r.exactQuote && (
                          <p className="mt-1 text-[11px] italic text-[#8e9bae]">
                            &ldquo;{r.exactQuote}&rdquo;
                          </p>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#f4f6f9]">
                  Unclear ({unclear.length})
                </h3>
                <ul className="mt-2 space-y-2 text-xs">
                  {unclear.length === 0 ? (
                    <li className="text-[#8e9bae]">None.</li>
                  ) : (
                    unclear.map((r) => (
                      <li
                        key={r.id}
                        className="rounded-xl border border-[#8e9bae]/35 bg-[#1f083b] p-2.5 text-[#f4f6f9]"
                      >
                        {editing ? (
                          <input
                            type="text"
                            aria-label={`Edit unclear item ${r.id}`}
                            value={r.value}
                            onChange={(e) => handleUpdateRequirementValue(r.id, e.target.value)}
                            className="w-full rounded border border-[#2e3b4e] bg-[#120324] px-2 py-1 text-xs text-[#f4f6f9]"
                          />
                        ) : (
                          <p>{r.value}</p>
                        )}
                        {r.contradictions && r.contradictions.length > 1 && (
                          <div className="mt-1.5 space-y-1 border-t border-[#2e3b4e]/60 pt-1.5 text-[11px] text-amber-200">
                            <p className="font-semibold">Conflict / change detected:</p>
                            {r.contradictions.map((c, ci) => (
                              <p key={ci} className="italic">
                                &ldquo;{c.exactQuote}&rdquo;
                              </p>
                            ))}
                          </div>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8e9bae]">
                  Missing ({missing.length})
                </h3>
                <ul className="mt-2 space-y-2 text-xs">
                  {missing.length === 0 ? (
                    <li className="text-[#8e9bae]">None.</li>
                  ) : (
                    missing.map((r) => (
                      <li
                        key={r.id}
                        className="rounded-xl border border-[#2e3b4e] bg-[#1f083b] p-2.5 text-[#8e9bae]"
                      >
                        {r.value} <span className="italic">(To be confirmed)</span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#f4f6f9]">
                  Deliverables Checklist (Confirmed Only)
                </h3>
                <ul className="mt-2 space-y-2 text-xs">
                  {brief.deliverables.length === 0 ? (
                    <li className="rounded-lg border border-dashed border-[#2e3b4e] px-3 py-2 text-[#8e9bae]">
                      To be confirmed
                    </li>
                  ) : (
                    brief.deliverables.map((d) => (
                      <li key={d.id}>
                        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#2e3b4e] bg-[#1f083b]/70 px-3 py-2 text-[#f4f6f9]">
                          <input
                            type="checkbox"
                            checked={d.done}
                            onChange={() => handleToggleDeliverable(d.id)}
                            data-testid={`deliverable-checkbox-${d.id}`}
                            aria-label={d.title}
                            className="h-4 w-4 accent-[#d4ff00]"
                          />
                          <span className={d.done ? 'line-through text-[#8e9bae]' : ''}>
                            {d.title}
                          </span>
                        </label>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#f4f6f9]">
                  Prioritised Client Questions
                </h3>
                <ul className="mt-2 space-y-2 text-xs">
                  {prioritisedQuestions.length === 0 ? (
                    <li className="text-[#8e9bae]">No pending questions.</li>
                  ) : (
                    prioritisedQuestions.map((r, idx) => (
                      <li
                        key={r.id}
                        className="rounded-lg border border-[#2e3b4e] bg-[#1f083b]/70 px-3 py-2 text-[#f4f6f9]"
                      >
                        <span className="mr-1.5 font-mono text-[10px] font-bold text-[#d4ff00]">
                          Q{idx + 1} [{r.status}]
                        </span>
                        {r.clarificationQuestion}
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
