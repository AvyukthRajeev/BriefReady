import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CreateSessionResponse } from '../../shared/api.ts';
import { CursorSpotlight } from '../components/CursorSpotlight.tsx';
import { LanguageSwitcher } from '../components/LanguageSwitcher.tsx';
import { Reveal } from '../components/Reveal.tsx';
import { Scroll3DModels } from '../components/Scroll3DModels.tsx';
import { Starfield } from '../components/Starfield.tsx';
import { apiFetch } from '../lib/api.ts';
import {
  signInWithApple,
  signInWithGithub,
  signInWithGoogle,
} from '../lib/firebase.ts';
import {
  getSavedLang,
  saveLang,
  TRANSLATIONS,
  type LangCode,
} from '../lib/i18n.ts';

type Role = 'freelancer' | 'client';

function extractToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const parts = trimmed.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

const ROLE_CONTENT: Record<
  Role,
  {
    eyebrow: string;
    headlineTop: string;
    headlineAccent: string;
    subtitle: string;
    calloutLabel: string;
    calloutText: string;
    benefitsEyebrow: string;
    benefitsTitle: string;
    benefitsSubtitle: string;
    benefits: Array<{
      badge: string;
      badgeClass: string;
      borderTop: string;
      hoverBorder: string;
      title: string;
      desc: string;
    }>;
    workflowTitle: string;
    workflow: Array<{ step: string; title: string; desc: string; tip: string }>;
  }
> = {
  freelancer: {
    eyebrow: 'For Freelancers · AI Scope Gatekeeper',
    headlineTop: 'Stop guessing.',
    headlineAccent: 'Start with verified scope.',
    subtitle:
      'Turn vague client messages into evidence-backed, editable briefs, linked deliverables, and protected scope.',
    calloutLabel: 'Proof or ask',
    calloutText: 'Every confirmed fact has a source.',
    benefitsEyebrow: 'Benefits for Freelancers',
    benefitsTitle: 'A gatekeeper, not a guesser',
    benefitsSubtitle:
      'Inspect every requirement against exact client quotes before quoting, building, or agreeing to revisions.',
    benefits: [
      {
        badge: 'Confirmed',
        badgeClass: 'bg-emerald-500/15 text-emerald-300',
        borderTop: 'border-t-emerald-400',
        hoverBorder: 'hover:border-emerald-400/40',
        title: 'Clearly stated and unambiguous',
        desc: 'Exact client quote + source ID',
      },
      {
        badge: 'Unclear',
        badgeClass: 'bg-amber-500/15 text-amber-300',
        borderTop: 'border-t-amber-400',
        hoverBorder: 'hover:border-amber-400/40',
        title: 'Vague, conditional, or conflicting',
        desc: 'Quote + targeted clarification question',
      },
      {
        badge: 'Missing',
        badgeClass: 'bg-rose-500/15 text-rose-300',
        borderTop: 'border-t-rose-400',
        hoverBorder: 'hover:border-rose-400/40',
        title: 'Applicable information not supplied',
        desc: 'To be confirmed; no invented evidence',
      },
    ],
    workflowTitle: 'Your workflow from raw brief to protected scope',
    workflow: [
      {
        step: 'STEP 1',
        title: 'Create / paste',
        desc: 'Start a session or share an intake link with your client.',
        tip: 'Shareable token links work across any browser.',
      },
      {
        step: 'STEP 2',
        title: 'Analyse',
        desc: 'AI extracts requirements, exact quotes, and possible conflicts.',
        tip: 'Unverified claims are never marked Confirmed.',
      },
      {
        step: 'STEP 3',
        title: 'Clarify',
        desc: 'Client answers or explicitly defers priority questions.',
        tip: 'Missing items are ranked first to save kickoff time.',
      },
      {
        step: 'STEP 4',
        title: 'Review',
        desc: 'Review the before/after brief and edit confirmed scope.',
        tip: 'Click any requirement to highlight its exact source quote.',
      },
      {
        step: 'STEP 5',
        title: 'Execute',
        desc: 'Verified scope becomes a task checklist and copyable updates.',
        tip: 'One-click client status updates need zero extra AI calls.',
      },
      {
        step: 'STEP 6',
        title: 'Protect',
        desc: 'Freeze Brief v1, flag later scope requests, and inspect the mind map.',
        tip: 'New requests after freeze are tagged as Scope Changes.',
      },
    ],
  },
  client: {
    eyebrow: 'For Clients · Guided Project Intake',
    headlineTop: 'Share your vision.',
    headlineAccent: 'Skip the technical jargon.',
    subtitle:
      'Describe what you want in plain language. BriefReady confirms what is clear, highlights what is missing, and keeps your project on track.',
    calloutLabel: 'Client Promise',
    calloutText: 'No surprises, no hidden assumptions.',
    benefitsEyebrow: 'Benefits for Clients',
    benefitsTitle: 'Clarity without the back-and-forth',
    benefitsSubtitle:
      'Spend under 3 minutes answering focused questions so your freelancer builds exactly what you expect.',
    benefits: [
      {
        badge: 'Plain Language',
        badgeClass: 'bg-pink-500/15 text-pink-300',
        borderTop: 'border-t-pink-400',
        hoverBorder: 'hover:border-pink-400/40',
        title: 'No technical jargon required',
        desc: 'Simple, focused questions instead of long spec documents',
      },
      {
        badge: 'Verified',
        badgeClass: 'bg-emerald-500/15 text-emerald-300',
        borderTop: 'border-t-emerald-400',
        hoverBorder: 'hover:border-emerald-400/40',
        title: 'Your exact words, preserved',
        desc: 'Nothing is assumed or invented without your confirmation',
      },
      {
        badge: 'Flexible',
        badgeClass: 'bg-amber-500/15 text-amber-300',
        borderTop: 'border-t-amber-400',
        hoverBorder: 'hover:border-amber-400/40',
        title: 'Answer now or decide later',
        desc: 'Defer open decisions without blocking project kickoff',
      },
    ],
    workflowTitle: 'How your project moves from idea to launch',
    workflow: [
      {
        step: 'STEP 1',
        title: 'Open your invite',
        desc: 'Sign in with the invite link or token from your freelancer.',
        tip: 'No account password needed—just your name and link.',
      },
      {
        step: 'STEP 2',
        title: 'Describe your project',
        desc: 'Write or paste what you need in your own words.',
        tip: 'Even a rough 2-sentence message works great.',
      },
      {
        step: 'STEP 3',
        title: 'See what is clear',
        desc: 'Instantly view Confirmed, Unclear, and Missing details.',
        tip: 'Every confirmed item links back to your exact words.',
      },
      {
        step: 'STEP 4',
        title: 'Answer or defer',
        desc: 'Reply to ranked questions or click Decide later.',
        tip: 'Takes less than 3 minutes to complete.',
      },
      {
        step: 'STEP 5',
        title: 'Track progress',
        desc: 'Receive clear, template-based status updates as tasks finish.',
        tip: 'Always know what is To Do, In Progress, and Done.',
      },
      {
        step: 'STEP 6',
        title: 'Request changes cleanly',
        desc: 'Log new ideas anytime without losing the original agreement.',
        tip: 'Keeps timelines and expectations transparent.',
      },
    ],
  },
};

const OUTCOME_EXAMPLES = [
  {
    id: 'confirmed',
    badge: 'CONFIRMED',
    badgeClass: 'bg-emerald-500/20 text-emerald-300',
    rowClass: 'border-emerald-400/30 bg-emerald-500/10',
    label: '5 pages',
    detail: 'Explicitly stated in client message ("5 pages"). Ready for deliverables.',
  },
  {
    id: 'unclear',
    badge: 'UNCLEAR',
    badgeClass: 'bg-amber-500/20 text-amber-300',
    rowClass: 'border-amber-400/30 bg-amber-500/10',
    label: 'Deadline: "ASAP"',
    detail: 'Vague timeframe. BriefReady asks: "What exact launch date do you need?"',
  },
  {
    id: 'missing',
    badge: 'MISSING',
    badgeClass: 'bg-rose-500/20 text-rose-300',
    rowClass: 'border-rose-400/30 bg-rose-500/10',
    label: 'Page names',
    detail: 'Not mentioned yet. Marked Missing—never guessed or invented.',
  },
];

export default function Home() {
  const navigate = useNavigate();

  const [lang, setLang] = useState<LangCode>(() => getSavedLang());
  const [role, setRole] = useState<Role>('freelancer');
  const [selectedOutcome, setSelectedOutcome] = useState<string>('confirmed');
  const [activeStep, setActiveStep] = useState<number>(0);
  const [nearBottom, setNearBottom] = useState(false);

  const [nameOrEmail, setNameOrEmail] = useState('');
  const [sessionInput, setSessionInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    function onScroll() {
      const scrollY = window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      setNearBottom(maxScroll > 100 && scrollY >= maxScroll - 220);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function selectRole(nextRole: Role) {
    setRole(nextRole);
    setActiveStep(0);
    setFormError(null);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const cleanedIdentity = nameOrEmail.trim();
    const token = extractToken(sessionInput);

    if (!cleanedIdentity) {
      setFormError(
        role === 'freelancer'
          ? 'Please enter your name or email to continue.'
          : 'Please enter your name or email so the freelancer knows who submitted.',
      );
      return;
    }

    if (role === 'client' && !token) {
      setFormError(
        'Please paste your invite link or session token (or click "Fill demo").',
      );
      return;
    }

    setSubmitting(true);
    const targetToken = token || 'demo-workspace';

    window.setTimeout(() => {
      if (role === 'freelancer') {
        navigate(`/workspace/${encodeURIComponent(targetToken)}`);
      } else {
        navigate(`/intake/${encodeURIComponent(targetToken)}`);
      }
    }, 250);
  }

  function handleLangChange(next: LangCode) {
    setLang(next);
    saveLang(next);
  }

  async function handleNewProject() {
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/sessions', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as CreateSessionResponse;
        navigate(`/intake/${encodeURIComponent(data.intakeToken)}`);
        return;
      }
    } catch {
      // Fallback to demo session when local API is not running
    }
    navigate('/intake/demo-intake');
  }

  async function handleOAuthSignIn(provider: 'google' | 'apple' | 'github') {
    setFormError(null);
    setSubmitting(true);
    try {
      const cred =
        provider === 'google'
          ? await signInWithGoogle()
          : provider === 'github'
            ? await signInWithGithub()
            : await signInWithApple();

      const email = cred.user.email || cred.user.displayName || 'User';
      setNameOrEmail(email);

      const token = extractToken(sessionInput);
      const targetToken =
        token || (role === 'freelancer' ? 'demo-workspace' : 'demo-intake');

      if (role === 'freelancer') {
        navigate(`/workspace/${encodeURIComponent(targetToken)}`);
      } else {
        navigate(`/intake/${encodeURIComponent(targetToken)}`);
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Sign-in failed. Please try again.';
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo() {
    setFormError(null);
    if (role === 'freelancer') {
      setNameOrEmail('eklavya@briefready.dev');
      setSessionInput('demo-workspace');
    } else {
      setNameOrEmail('client@harborroast.com');
      setSessionInput('demo-intake');
    }
  }

  function handleCornerScroll() {
    if (nearBottom) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      document.getElementById('login-window')?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  const content = ROLE_CONTENT[role];
  const t = TRANSLATIONS[lang];
  const activeOutcome =
    OUTCOME_EXAMPLES.find((o) => o.id === selectedOutcome) ?? OUTCOME_EXAMPLES[0];

  return (
    <div className="relative min-h-screen text-slate-100">
      <Starfield />
      <CursorSpotlight />
      <Scroll3DModels />

      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#06050a]/60 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <a href="#top" className="group inline-flex flex-col">
            <span className="text-xl font-bold tracking-tight text-white">
              BriefReady
            </span>
            <span className="mt-0.5 h-0.5 w-12 rounded-full bg-gradient-to-r from-pink-500 to-fuchsia-400 transition-all duration-300 group-hover:w-full" />
          </a>

          <nav className="flex items-center gap-2.5 text-sm text-slate-300 sm:gap-4">
            <a href="#outcomes" className="hidden transition hover:text-white md:inline">
              {t.benefits}
            </a>
            <a href="#workflow" className="hidden transition hover:text-white md:inline">
              {t.workflow}
            </a>
            <LanguageSwitcher lang={lang} onChange={handleLangChange} />
            <div className="flex items-center rounded-xl border border-white/15 bg-white/[0.05] p-0.5 backdrop-blur-md">
              <button
                type="button"
                onClick={() => selectRole('freelancer')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  role === 'freelancer'
                    ? 'bg-pink-500/25 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.freelancer}
              </button>
              <button
                type="button"
                onClick={() => selectRole('client')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  role === 'client'
                    ? 'bg-pink-500/25 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.client}
              </button>
            </div>
            <a
              href="#login-window"
              className="hidden rounded-xl border border-pink-500/45 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-pink-200 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-pink-500/20 sm:inline-flex"
            >
              {t.getStarted}
            </a>
          </nav>
        </div>
      </header>

      {/* PAGE 1: Hero + Interactive Preview (No Login Form Here!) */}
      <section id="top" className="relative z-10">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="space-y-6 lg:col-span-6">
            <Reveal>
              <p className="inline-flex items-center gap-2 rounded-full border border-pink-500/35 bg-white/[0.05] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-pink-300 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-pink-400" />
                {role === 'freelancer' ? t.freelancerEyebrow : t.clientEyebrow}
              </p>
            </Reveal>

            <Reveal delayMs={80}>
              <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
                {role === 'freelancer'
                  ? t.freelancerHeadlineTop
                  : t.clientHeadlineTop}
                <br />
                <span className="bg-gradient-to-r from-pink-300 via-fuchsia-200 to-violet-200 bg-clip-text text-transparent">
                  {role === 'freelancer'
                    ? t.freelancerHeadlineAccent
                    : t.clientHeadlineAccent}
                </span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                {role === 'freelancer' ? t.freelancerSubtitle : t.clientSubtitle}
              </p>
            </Reveal>

            <Reveal delayMs={140}>
              <div className="border-l-4 border-pink-500 pl-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-pink-300">
                  {role === 'freelancer'
                    ? t.freelancerCalloutLabel
                    : t.clientCalloutLabel}
                </p>
                <p className="mt-0.5 text-base font-semibold text-white underline decoration-pink-500/60 underline-offset-4">
                  {role === 'freelancer'
                    ? t.freelancerCalloutText
                    : t.clientCalloutText}
                </p>
              </div>
            </Reveal>

            <Reveal delayMs={180}>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href="#outcomes"
                  className="rounded-xl border border-pink-500/50 bg-white/[0.08] px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-pink-500/25 hover:shadow-[0_0_24px_rgba(236,72,153,0.35)]"
                >
                  {t.seeHowItWorks}
                </a>
                <a
                  href="#login-window"
                  className="rounded-xl border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-slate-200 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-white/10"
                >
                  {t.jumpToSignIn}
                </a>
              </div>
            </Reveal>
          </div>

          {/* Interactive "One Request. Three Outcomes." Card */}
          <div className="lg:col-span-6">
            <Reveal delayMs={140}>
              <div className="rounded-2xl border border-white/15 bg-white/[0.045] p-5 shadow-[0_0_45px_rgba(219,39,119,0.12)] backdrop-blur-xl sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-pink-300">
                    {t.interactiveDemoTitle}
                  </p>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
                    {t.livePreview}
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 backdrop-blur-md">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {t.clientRequestLabel}
                  </p>
                  <p className="mt-1 text-sm font-medium text-white">
                    {t.sampleRequestQuote}
                  </p>
                </div>

                <div className="my-2.5 flex justify-center text-pink-400" aria-hidden="true">
                  ↓
                </div>

                <div className="space-y-2">
                  {OUTCOME_EXAMPLES.map((item) => {
                    const isActive = item.id === selectedOutcome;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedOutcome(item.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left backdrop-blur-sm transition duration-200 ${
                          item.rowClass
                        } ${
                          isActive
                            ? 'scale-[1.01] ring-1 ring-white/40'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <span
                          className={`w-24 shrink-0 rounded-md px-2 py-0.5 text-center text-[11px] font-bold ${item.badgeClass}`}
                        >
                          {item.badge}
                        </span>
                        <span className="text-sm font-medium text-slate-100">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-xs text-slate-300">
                  <span className="font-semibold text-pink-300">
                    {activeOutcome.badge}:{' '}
                  </span>
                  {activeOutcome.detail}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* PAGE 2: Role-Specific Benefits + Interactive 6-Step Workflow */}
      <section id="outcomes" className="relative z-10 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-wider text-pink-400">
              {role === 'freelancer'
                ? t.freelancerBenefitsEyebrow
                : t.clientBenefitsEyebrow}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {role === 'freelancer'
                ? t.freelancerBenefitsTitle
                : t.clientBenefitsTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
              {role === 'freelancer'
                ? t.freelancerBenefitsSubtitle
                : t.clientBenefitsSubtitle}
            </p>
          </Reveal>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {content.benefits.map((item, idx) => (
              <Reveal key={item.badge} delayMs={idx * 80}>
                <div
                  className={`h-full rounded-2xl border border-white/12 border-t-2 ${item.borderTop} bg-white/[0.04] p-6 backdrop-blur-xl transition duration-300 hover:-translate-y-1 ${item.hoverBorder}`}
                >
                  <span
                    className={`inline-block rounded-lg px-2.5 py-1 text-xs font-bold ${item.badgeClass}`}
                  >
                    {item.badge}
                  </span>
                  <p className="mt-3 text-sm font-semibold text-white">
                    {item.title}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="workflow" className="relative z-10 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-wider text-pink-400">
              {t.interactiveWorkflowEyebrow}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {role === 'freelancer'
                ? t.freelancerWorkflowTitle
                : t.clientWorkflowTitle}
            </h2>
          </Reveal>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {content.workflow.map((item, idx) => {
              const isSelected = activeStep === idx;
              return (
                <Reveal key={item.step} delayMs={idx * 60}>
                  <button
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`flex h-full w-full flex-col justify-between rounded-2xl border p-5 text-left backdrop-blur-xl transition duration-300 hover:-translate-y-1 ${
                      isSelected
                        ? 'border-pink-500/60 bg-white/[0.08] shadow-[0_0_28px_rgba(236,72,153,0.2)]'
                        : 'border-white/12 bg-white/[0.04] hover:border-pink-500/35'
                    }`}
                  >
                    <div>
                      <span className="inline-block rounded-md border border-pink-500/35 bg-pink-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-pink-300">
                        {item.step}
                      </span>
                      <h3 className="mt-3 text-base font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                    {isSelected && (
                      <p className="mt-3 rounded-lg border border-pink-500/30 bg-pink-500/10 px-2.5 py-1.5 text-xs text-pink-200">
                        {item.tip}
                      </p>
                    )}
                  </button>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* PAGE 3: Get Started CTA + Dual-Role Login Window at the End */}
      <section id="login-window" className="relative z-10 py-16">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <Reveal>
            <div className="mb-8 text-center">
              <span className="inline-block rounded-full border border-pink-500/35 bg-white/[0.05] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-pink-300 backdrop-blur-md">
                {t.getStarted}
              </span>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-white">
                {t.readyToStart}
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                {t.readyToStartSub}
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={100}>
            <div className="rounded-2xl border border-pink-500/35 bg-white/[0.05] p-6 shadow-[0_0_50px_rgba(219,39,119,0.18)] backdrop-blur-xl sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {role === 'freelancer'
                      ? t.freelancerSignIn
                      : t.clientSignIn}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {role === 'freelancer'
                      ? t.freelancerSignInSub
                      : t.clientSignInSub}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fillDemo}
                  className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-pink-300 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-white/12"
                >
                  {t.fillDemo}
                </button>
              </div>

              {/* Role Switcher */}
              <div
                role="tablist"
                aria-label="Select your role"
                className="mt-5 grid grid-cols-2 rounded-xl border border-white/10 bg-black/40 p-1 backdrop-blur-md"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === 'freelancer'}
                  onClick={() => selectRole('freelancer')}
                  className={`rounded-lg py-2 text-xs font-semibold transition duration-200 ${
                    role === 'freelancer'
                      ? 'border border-pink-500/45 bg-pink-500/20 text-white shadow-[0_0_16px_rgba(236,72,153,0.25)]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Freelancer
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === 'client'}
                  onClick={() => selectRole('client')}
                  className={`rounded-lg py-2 text-xs font-semibold transition duration-200 ${
                    role === 'client'
                      ? 'border border-pink-500/45 bg-pink-500/20 text-white shadow-[0_0_16px_rgba(236,72,153,0.25)]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Client
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="identity-input"
                    className="block text-xs font-medium text-slate-300"
                  >
                    {role === 'freelancer'
                      ? 'Freelancer name or email'
                      : 'Your name or email'}
                  </label>
                  <input
                    id="identity-input"
                    type="text"
                    value={nameOrEmail}
                    onChange={(e) => {
                      setNameOrEmail(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={
                      role === 'freelancer'
                        ? 'e.g., eklavya@studio.com'
                        : 'e.g., alex@harborroast.com'
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-500/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="token-input"
                    className="block text-xs font-medium text-slate-300"
                  >
                    {role === 'freelancer'
                      ? 'Workspace token (leave blank for demo)'
                      : 'Client invite link or session token'}
                  </label>
                  <input
                    id="token-input"
                    type="text"
                    value={sessionInput}
                    onChange={(e) => {
                      setSessionInput(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder={
                      role === 'freelancer'
                        ? 'e.g., demo-workspace'
                        : 'Paste invite link or token (e.g., demo-intake)'
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md focus:border-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-500/25"
                  />
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                  >
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl border border-pink-500/55 bg-white/[0.08] px-4 py-3 text-sm font-semibold text-white backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-pink-500/25 hover:shadow-[0_0_26px_rgba(236,72,153,0.4)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting
                    ? t.opening
                    : role === 'freelancer'
                      ? t.openWorkspaceBtn
                      : t.openIntakeBtn}
                </button>
              </form>

              {/* OAuth Providers (Firebase Auth) */}
              <div className="mt-5">
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-white/10" />
                  <span className="mx-3 shrink text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Or continue with
                  </span>
                  <div className="flex-grow border-t border-white/10" />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleOAuthSignIn('google')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-white/12 disabled:opacity-50"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                      />
                    </svg>
                    Google
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleOAuthSignIn('apple')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-white/12 disabled:opacity-50"
                  >
                    <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                    </svg>
                    Apple
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleOAuthSignIn('github')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-white/12 disabled:opacity-50"
                  >
                    <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2.16c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11.02 11.02 0 015.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.25 5.67.41.35.78 1.05.78 2.12v3.14c0 .31.21.68.8.56A11.51 11.51 0 0023.5 12C23.5 5.65 18.35.5 12 .5z" />
                    </svg>
                    GitHub
                  </button>
                </div>
              </div>

              {role === 'freelancer' && (
                <div className="mt-4 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={handleNewProject}
                    disabled={submitting}
                    className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-200 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:bg-white/10 disabled:opacity-60"
                  >
                    {t.createProject}
                  </button>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Floating Corner Scroll Indicator Button */}
      <button
        type="button"
        onClick={handleCornerScroll}
        className="fixed right-5 bottom-5 z-30 inline-flex items-center gap-1.5 rounded-full border border-pink-500/45 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-pink-200 shadow-[0_0_20px_rgba(236,72,153,0.28)] backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:bg-pink-500/25"
      >
        {nearBottom ? t.backToTop : t.scrollToGetStarted}
      </button>

      <footer className="relative z-10 py-8 text-center text-xs text-slate-500">
        {t.footerText}
      </footer>
    </div>
  );
}
