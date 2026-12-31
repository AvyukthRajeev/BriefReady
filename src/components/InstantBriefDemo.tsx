import { useEffect, useRef, useState } from 'react';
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
  sourceLabel: 'Pre-computed Sample (Verified)' | 'Live Gemini AI (Proof-or-Ask Verified)';
}

const DRAFT_STORAGE_KEY = 'briefready_instant_demo_draft_v1';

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
  const [copied, setCopied] = useState(false);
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
    setBrief({
      originalRequest: sample.originalRequest,
      requirements: sample.requirements as Requirement[],
      deliverables: sample.deliverables,
      sourceLabel: 'Pre-computed Sample (Verified)',
    });
  }

  async function handleGenerate() {
    const trimmed = input.trim();
    if (!trimmed) {
      setStatusMessage('Enter a project request or click one of the sample buttons above.');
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
          deliverables:
            deliverables.length > 0
              ? deliverables
              : [{ id: 'del-clarify', title: 'Clarify open scope questions with client', done: false }],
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
        ? ` (Resets: ${new Date(errData.resetAt).toLocaleTimeString()})`
        : '';
      setStatusMessage(
        errData?.error
          ? `${errData.error}${resetHint}`
          : 'Live AI quota or rate limit reached.',
      );
    } catch {
      setStatusMessage('Could not reach /api/analyse right now.');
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

  function formatBriefMarkdown(current: BriefOutputState): string {
    const confirmed = current.requirements.filter((r) => r.status === 'CONFIRMED');
    const unclear = current.requirements.filter((r) => r.status === 'UNCLEAR');
    const missing = current.requirements.filter((r) => r.status === 'MISSING');
    const questions = current.requirements
      .filter((r) => r.clarificationQuestion && r.status !== 'CONFIRMED')
      .map((r) => `- ${r.clarificationQuestion}`);

    return [
      '# BriefReady Project Brief',
      '',
      '## Original Request Quoted',
      `> ${current.originalRequest}`,
      '',
      '## Confirmed Requirements',
      ...(confirmed.length
        ? confirmed.map((r) => `- ${r.value} (Quote: "${r.exactQuote ?? ''}")`)
        : ['- None yet']),
      '',
      '## Unclear Wording & Ambiguities',
      ...(unclear.length ? unclear.map((r) => `- ${r.value}`) : ['- None']),
      '',
      '## Missing Decisions',
      ...(missing.length ? missing.map((r) => `- ${r.value}`) : ['- None']),
      '',
      '## Deliverables Checklist',
      ...current.deliverables.map((d) => `- [${d.done ? 'x' : ' '}] ${d.title}`),
      '',
      '## Questions to Ask the Client',
      ...(questions.length ? questions : ['- None']),
    ].join('\n');
  }

  async function handleCopyBrief() {
    if (!brief) return;
    const formatted = formatBriefMarkdown(brief);
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setCopyFallbackText(null);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyFallbackText(formatted);
      window.setTimeout(() => fallbackRef.current?.select(), 50);
    }
  }

  const confirmed = brief?.requirements.filter((r) => r.status === 'CONFIRMED') ?? [];
  const unclear = brief?.requirements.filter((r) => r.status === 'UNCLEAR') ?? [];
  const missing = brief?.requirements.filter((r) => r.status === 'MISSING') ?? [];
  const questions =
    brief?.requirements.filter((r) => r.clarificationQuestion && r.status !== 'CONFIRMED') ?? [];

  return (
    <section
      id="instant-demo"
      data-testid="instant-brief-demo"
      className="col-span-12 mt-4 text-left"
    >
      <div className="glass-card rounded-3xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#f4f6f9] sm:text-xl">
              Interactive Brief Sandbox
            </h2>
            <p className="mt-1 text-xs text-[#8e9bae]">
              Preview a verified sample or paste any client message to generate a Proof-or-Ask brief.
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

        {/* Visible How-to-test panel */}
        <div
          data-testid="how-to-test-panel"
          className="mt-4 rounded-2xl border border-[#3d0b63] bg-[#120324]/75 p-4 text-xs text-[#8e9bae]"
        >
          <p className="font-semibold text-[#d4ff00]">Quick Walkthrough:</p>
          <ol className="mt-1.5 list-inside list-decimal space-y-1">
            <li>Click a sample button below to inspect pre-computed, verifier-checked output with zero API wait.</li>
            <li>Or edit/paste any request and click <strong className="text-[#f4f6f9]">Generate Brief</strong> to test live Gemini extraction.</li>
            <li>Toggle <strong className="text-[#f4f6f9]">Edit Brief</strong>, check deliverables, or click <strong className="text-[#f4f6f9]">Copy Brief</strong>.</li>
          </ol>
        </div>

        {/* Sample Buttons */}
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            data-testid="sample-ecommerce-btn"
            aria-label="Load Sample: Vague E-commerce Request"
            onClick={() => loadSample('ecommerce')}
            className="btn-violet rounded-xl px-4 py-2 text-xs"
          >
            Load Sample: Vague E-commerce Request
          </button>
          <button
            type="button"
            data-testid="sample-saas-btn"
            aria-label="Load Sample: SaaS Dashboard Brief"
            onClick={() => loadSample('saas')}
            className="btn-violet rounded-xl px-4 py-2 text-xs"
          >
            Load Sample: SaaS Dashboard Brief
          </button>
        </div>

        {/* Input Box + Generate */}
        <div className="mt-4 space-y-3">
          <label htmlFor="instant-brief-input" className="sr-only">
            Client project request
          </label>
          <textarea
            id="instant-brief-input"
            data-testid="instant-brief-input"
            aria-label="Client project request"
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste a vague client message here (e.g., 'Need a 5-page bakery website with online ordering ASAP')..."
            className="w-full rounded-2xl border border-[#2e3b4e] bg-[#120324] px-4 py-3 text-sm text-[#f4f6f9] placeholder:text-[#8e9bae] focus:border-[#d4ff00] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="generate-brief-btn"
              aria-label="Generate Brief"
              onClick={() => void handleGenerate()}
              disabled={loading}
              className="btn-premium rounded-xl px-5 py-2.5 text-sm disabled:opacity-50"
            >
              {loading ? 'Analyzing...' : 'Generate Brief'}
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
            {statusMessage && (
              <div role="status" className="flex flex-wrap items-center gap-2 text-xs text-[#d4ff00]">
                <span>{statusMessage}</span>
                <button
                  type="button"
                  data-testid="fallback-sample-btn"
                  onClick={() => loadSample('ecommerce')}
                  className="rounded-lg border border-[#d4ff00]/50 bg-[#1f083b] px-2.5 py-1 text-[11px] font-semibold text-[#d4ff00] hover:bg-[#3d0b63]"
                >
                  Load Sample Result
                </button>
              </div>
            )}
          </div>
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
                  aria-label="Copy Brief"
                  onClick={() => void handleCopyBrief()}
                  className="btn-premium rounded-lg px-3 py-1.5 text-xs"
                >
                  {copied ? 'Copied!' : 'Copy Brief'}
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
                  aria-label="Copy brief fallback text"
                  data-testid="copy-fallback-textarea"
                  className="w-full rounded-xl border border-[#2e3b4e] bg-[#1f083b] p-2.5 text-xs text-[#f4f6f9]"
                />
              </div>
            )}

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8e9bae]">
                Original Request Quoted
              </h3>
              <blockquote className="mt-1.5 rounded-xl border-l-2 border-[#d4ff00] bg-[#1f083b]/70 px-4 py-2.5 text-sm italic text-[#f4f6f9]">
                {brief.originalRequest}
              </blockquote>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4ff00]">
                  Confirmed Requirements ({confirmed.length})
                </h3>
                <ul className="mt-2 space-y-2 text-xs">
                  {confirmed.length === 0 ? (
                    <li className="text-[#8e9bae]">None confirmed yet.</li>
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
                  Unclear Wording &amp; Ambiguities ({unclear.length})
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
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8e9bae]">
                  Missing Decisions ({missing.length})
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
                        {r.value}
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#f4f6f9]">
                  Deliverables Checklist
                </h3>
                <ul className="mt-2 space-y-2 text-xs">
                  {brief.deliverables.map((d) => (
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
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#f4f6f9]">
                  Questions to Ask the Client
                </h3>
                <ul className="mt-2 space-y-2 text-xs">
                  {questions.length === 0 ? (
                    <li className="text-[#8e9bae]">No pending questions.</li>
                  ) : (
                    questions.map((r) => (
                      <li
                        key={r.id}
                        className="rounded-lg border border-[#2e3b4e] bg-[#1f083b]/70 px-3 py-2 text-[#f4f6f9]"
                      >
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
