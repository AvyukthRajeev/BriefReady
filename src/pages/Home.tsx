import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CreateSessionResponse } from '../../shared/api.ts';
import { LanguageSwitcher } from '../components/LanguageSwitcher.tsx';
import { Reveal } from '../components/Reveal.tsx';
import { Scroll3DModels } from '../components/Scroll3DModels.tsx';
import { Starfield } from '../components/Starfield.tsx';
import { apiFetch } from '../lib/api.ts';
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
  const [roleChosen, setRoleChosen] = useState(false);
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

  if (!roleChosen) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-12 text-slate-100">
        <Starfield />

        {/* Ambient cosmic nebula orbs & orbital rings */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-fuchsia-600/25 blur-[120px] animate-pulse" />
          <div className="absolute -bottom-28 -right-20 h-[28rem] w-[28rem] rounded-full bg-emerald-500/20 blur-[130px] animate-pulse" />
          <div className="absolute left-1/2 top-1/2 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
          <div className="absolute left-1/2 top-1/2 h-[52rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-pink-400/[0.07]" />
          <div className="absolute left-1/2 top-1/2 h-[68rem] w-[68rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-400/[0.05]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,rgba(6,5,10,0.75)_100%)]" />
        </div>

        {/* Language switcher */}
        <div className="fixed right-4 top-4 z-20 sm:right-6 sm:top-6">
          <LanguageSwitcher lang={lang} onChange={handleLangChange} />
        </div>

        {/* Main portal */}
        <div className="relative z-10 w-full max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-xs font-medium tracking-wide text-pink-200 shadow-[0_0_24px_rgba(236,72,153,0.2)] backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
            BriefReady · AI Scope Gatekeeper · 6 Languages
          </div>

          <h1 className="mt-7 text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-6xl">
            Enter as a{' '}
            <span className="bg-gradient-to-r from-pink-400 via-fuchsia-300 to-emerald-300 bg-clip-text text-transparent">
              Freelancer
            </span>
            <br className="hidden sm:block" /> or a{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-pink-400 bg-clip-text text-transparent">
              Client
            </span>
            ?
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-sm text-slate-300/90 sm:text-base">
            Pick your portal. BriefReady adapts the entire workflow, proof checks,
            and live workspace around your role.
          </p>

          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {/* Freelancer Portal Card */}
            <button
              type="button"
              onClick={() => {
                selectRole('freelancer');
                setRoleChosen(true);
              }}
              className="group relative rounded-3xl p-[1px] text-left transition duration-300 hover:-translate-y-2 focus:outline-none focus:ring-2 focus:ring-pink-400/70"
            >
              <span className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-pink-500/60 via-fuchsia-500/20 to-white/10 opacity-60 transition duration-300 group-hover:opacity-100 group-hover:shadow-[0_0_50px_rgba(236,72,153,0.35)]" />
              <div className="relative flex h-full flex-col rounded-[23px] bg-[#0b0814]/90 p-7 backdrop-blur-2xl sm:p-8">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-pink-400/30 bg-pink-500/15 text-pink-300 shadow-[0_0_24px_rgba(236,72,153,0.25)] transition duration-300 group-hover:scale-110">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                    </svg>
                  </div>
                  <span className="rounded-full border border-pink-400/30 bg-pink-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-pink-200">
                    Builder Mode
                  </span>
                </div>

                <h2 className="mt-6 text-2xl font-bold tracking-tight text-white">
                  I&apos;m a Freelancer
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Turn vague client messages into verified, editable briefs, linked
                  deliverables, and locked scope.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200">
                    Exact Quote Proof
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200">
                    Freeze Scope
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200">
                    Mind Map
                  </span>
                </div>

                <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-4">
                  <span className="text-sm font-semibold text-pink-300">
                    Enter Freelancer Portal
                  </span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-pink-500/20 text-pink-200 transition duration-300 group-hover:translate-x-1 group-hover:bg-pink-500 group-hover:text-white">
                    →
                  </span>
                </div>
              </div>
            </button>

            {/* Client Portal Card */}
            <button
              type="button"
              onClick={() => {
                selectRole('client');
                setRoleChosen(true);
              }}
              className="group relative rounded-3xl p-[1px] text-left transition duration-300 hover:-translate-y-2 focus:outline-none focus:ring-2 focus:ring-emerald-400/70"
            >
              <span className="pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-br from-emerald-400/60 via-cyan-400/20 to-white/10 opacity-60 transition duration-300 group-hover:opacity-100 group-hover:shadow-[0_0_50px_rgba(52,211,153,0.3)]" />
              <div className="relative flex h-full flex-col rounded-[23px] bg-[#071112]/90 p-7 backdrop-blur-2xl sm:p-8">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.25)] transition duration-300 group-hover:scale-110">
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5m-9 6l2.4-2.4A2 2 0 017.8 17H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12.2c0 .9 1.1 1.3 1.7.7z" />
                    </svg>
                  </div>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-emerald-200">
                    Guided Intake
                  </span>
                </div>

                <h2 className="mt-6 text-2xl font-bold tracking-tight text-white">
                  I&apos;m a Client
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Share your vision in plain language and answer quick questions —
                  no jargon, no surprises, no login needed.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200">
                    No Login Needed
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200">
                    AI Doubt Bot
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200">
                    Live Progress
                  </span>
                </div>

                <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-4">
                  <span className="text-sm font-semibold text-emerald-300">
                    Enter Client Portal
                  </span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-200 transition duration-300 group-hover:translate-x-1 group-hover:bg-emerald-500 group-hover:text-white">
                    →
                  </span>
                </div>
              </div>
            </button>
          </div>

          <p className="mt-8 text-xs text-slate-400">
            You can switch roles anytime inside the navigation bar.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen text-slate-100">
      <Starfield />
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
