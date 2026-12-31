import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { CreateSessionResponse } from '../../shared/api.ts';
import { CursorSpotlight } from '../components/CursorSpotlight.tsx';
import { Reveal } from '../components/Reveal.tsx';
import { InstantBriefDemo } from '../components/InstantBriefDemo.tsx';
import { Starfield } from '../components/Starfield.tsx';
import { apiFetch } from '../lib/api.ts';
import {
  isFirebaseConfigured,
  signInWithApple,
  signInWithGoogle,
} from '../lib/firebase.ts';
import { TRANSLATIONS } from '../lib/i18n.ts';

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
        badgeClass: 'bg-[#3d0b63] text-[#d4ff00]',
        borderTop: 'border-t-[#3d0b63]',
        hoverBorder: 'hover:border-[#d4ff00]/45',
        title: 'No technical jargon required',
        desc: 'Simple, focused questions instead of long spec documents',
      },
      {
        badge: 'Verified',
        badgeClass: 'bg-[#d4ff00] text-[#120324]',
        borderTop: 'border-t-[#d4ff00]',
        hoverBorder: 'hover:border-[#d4ff00]/60',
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

function StaggerLetters({
  text,
  baseDelay = 0,
  className = '',
}: {
  text: string;
  baseDelay?: number;
  className?: string;
}) {
  return (
    <span className={className} aria-label={text}>
      {text.split('').map((char, idx) => (
        <span
          key={`${char}-${idx}`}
          aria-hidden="true"
          style={{ animationDelay: `${baseDelay + idx * 18}ms` }}
          className="animate-letter-reveal"
        >
          {char === ' ' ? '\u00A0' : char}
        </span>
      ))}
    </span>
  );
}

export default function Home() {
  const navigate = useNavigate();

  const [role, setRole] = useState<Role>('freelancer');
  const [roleChosen, setRoleChosen] = useState(false);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [beamTab, setBeamTab] = useState<'gatekeeper' | 'shield'>('gatekeeper');
  const [beamFocus, setBeamFocus] = useState<'pages' | 'asap' | 'missing'>('pages');
  const [clientTab, setClientTab] = useState<'question' | 'progress'>('question');
  const [clientChoice, setClientChoice] = useState<'friday' | 'month' | 'later' | null>(null);

  const beamContainerRef = useRef<HTMLDivElement | null>(null);
  const pagesWordRef = useRef<HTMLElement | null>(null);
  const asapWordRef = useRef<HTMLElement | null>(null);
  const missingWordRef = useRef<HTMLElement | null>(null);
  const confirmedCardRef = useRef<HTMLButtonElement | null>(null);
  const unclearCardRef = useRef<HTMLButtonElement | null>(null);
  const missingCardRef = useRef<HTMLButtonElement | null>(null);

  const [beamPaths, setBeamPaths] = useState<{
    width: number;
    height: number;
    pages: string;
    pagesStart: { x: number; y: number } | null;
    asap: string;
    asapStart: { x: number; y: number } | null;
    missing: string;
    missingStart: { x: number; y: number } | null;
  }>({
    width: 0,
    height: 0,
    pages: '',
    pagesStart: null,
    asap: '',
    asapStart: null,
    missing: '',
    missingStart: null,
  });

  const measureBeams = useCallback(() => {
    const container = beamContainerRef.current;
    const pagesWord = pagesWordRef.current;
    const asapWord = asapWordRef.current;
    const missingWord = missingWordRef.current;
    const confirmedCard = confirmedCardRef.current;
    const unclearCard = unclearCardRef.current;
    const missingCard = missingCardRef.current;

    if (
      !container ||
      !pagesWord ||
      !asapWord ||
      !missingWord ||
      !confirmedCard ||
      !unclearCard ||
      !missingCard
    ) {
      return;
    }

    const cRect = container.getBoundingClientRect();
    const toLocal = (rect: DOMRect, xRatio: number, yRatio: number) => ({
      x: rect.left - cRect.left + rect.width * xRatio,
      y: rect.top - cRect.top + rect.height * yRatio,
    });

    const pStart = toLocal(pagesWord.getBoundingClientRect(), 0.5, 1);
    const pEnd = toLocal(confirmedCard.getBoundingClientRect(), 0.5, 0);
    const pMidY = (pStart.y + pEnd.y) / 2;
    const pagesPath = `M ${pStart.x} ${pStart.y} C ${pStart.x} ${pMidY}, ${pEnd.x} ${pMidY}, ${pEnd.x} ${pEnd.y}`;

    const aStart = toLocal(asapWord.getBoundingClientRect(), 0.5, 1);
    const aEnd = toLocal(unclearCard.getBoundingClientRect(), 0.5, 0);
    const aMidY = (aStart.y + aEnd.y) / 2;
    const asapPath = `M ${aStart.x} ${aStart.y} C ${aStart.x} ${aMidY}, ${aEnd.x} ${aMidY}, ${aEnd.x} ${aEnd.y}`;

    const mStart = toLocal(missingWord.getBoundingClientRect(), 0.5, 1);
    const mEnd = toLocal(missingCard.getBoundingClientRect(), 0.5, 0);
    const mMidY = (mStart.y + mEnd.y) / 2;
    const missingPath = `M ${mStart.x} ${mStart.y} C ${mStart.x} ${mMidY}, ${mEnd.x} ${mMidY}, ${mEnd.x} ${mEnd.y}`;

    setBeamPaths({
      width: cRect.width,
      height: cRect.height,
      pages: pagesPath,
      pagesStart: pStart,
      asap: asapPath,
      asapStart: aStart,
      missing: missingPath,
      missingStart: mStart,
    });
  }, []);

  useLayoutEffect(() => {
    if (!roleChosen || beamTab !== 'gatekeeper') return;
    const raf = window.requestAnimationFrame(measureBeams);
    const container = beamContainerRef.current;
    const observer =
      typeof ResizeObserver !== 'undefined' && container
        ? new ResizeObserver(measureBeams)
        : null;
    if (observer && container) {
      observer.observe(container);
    }
    window.addEventListener('resize', measureBeams);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measureBeams);
      observer?.disconnect();
    };
  }, [roleChosen, beamTab, measureBeams]);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [nearBottom, setNearBottom] = useState(false);

  const [nameOrEmail, setNameOrEmail] = useState('');
  const [sessionInput, setSessionInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let raf = 0;
    function onScroll() {
      const scrollY = window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      setNearBottom(maxScroll > 100 && scrollY >= maxScroll - 220);
      if (!raf) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          setScrollRatio(maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0);
        });
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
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
        navigate(
          targetToken === 'demo-workspace'
            ? '/dashboard'
            : `/workspace/${encodeURIComponent(targetToken)}`,
        );
      } else {
        navigate(
          targetToken === 'demo-intake' || targetToken === 'demo-workspace'
            ? '/client'
            : `/client?invite=${encodeURIComponent(targetToken)}`,
        );
      }
    }, 250);
  }

  async function handleNewProject() {
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/sessions', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as CreateSessionResponse;
        navigate(`/client?invite=${encodeURIComponent(data.intakeToken)}`);
        return;
      }
    } catch {
      // Fallback to demo session when local API is not running
    }
    navigate('/client');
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
  const t = TRANSLATIONS.en;

  if (!roleChosen) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-12 text-slate-100">
        <Starfield />
        <CursorSpotlight />

        {/* Ambient cosmic nebula orbs & orbital rings */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-[#3d0b63]/55 blur-[120px] animate-pulse" />
          <div className="absolute -bottom-28 -right-20 h-[28rem] w-[28rem] rounded-full bg-[#d4ff00]/12 blur-[130px] animate-pulse" />
          <div className="absolute left-1/2 top-1/2 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#f4f6f9]/[0.06]" />
          <div className="absolute left-1/2 top-1/2 h-[52rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#3d0b63]/55" />
          <div className="absolute left-1/2 top-1/2 h-[68rem] w-[68rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#d4ff00]/[0.06]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,rgba(18,3,36,0.78)_100%)]" />
        </div>

        {/* Main portal: 12-column grid, 3-size type scale, Acid Lime focal accent */}
        <div className="relative z-10 mx-auto grid w-full max-w-5xl grid-cols-12 gap-6 text-center">
          <div className="col-span-12">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#d4ff00]/35 bg-[#1f083b]/85 px-4 py-1.5 text-sm font-medium tracking-wide text-[#d4ff00] backdrop-blur-md">
              <img
                src="/logo.jpg"
                alt="BriefReady logo"
                className="h-6 w-6 rounded-lg object-cover ring-1 ring-[#d4ff00]/40"
              />
              BriefReady · AI Scope Gatekeeper
            </div>

            <h1 className="mt-7 text-4xl font-extrabold leading-tight tracking-tight text-[#f4f6f9] sm:text-6xl">
              <StaggerLetters text="Enter as a " baseDelay={0} />
              <StaggerLetters
                text="Freelancer"
                baseDelay={180}
                className="text-[#f4f6f9]"
              />
              <br className="hidden sm:block" />
              <StaggerLetters text=" or a " baseDelay={360} />
              <StaggerLetters
                text="Client"
                baseDelay={460}
                className="text-[#d4ff00]"
              />
              <StaggerLetters text="?" baseDelay={560} />
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#8e9bae]">
              Pick your portal. BriefReady adapts the entire workflow, proof checks,
              and live workspace around your role.
            </p>
          </div>

          {/* Freelancer Portal Card (6 cols) */}
          <button
            type="button"
            onClick={() => {
              selectRole('freelancer');
              setRoleChosen(true);
            }}
            className="group glass-card col-span-12 rounded-3xl p-7 text-left transition-all duration-200 hover:-translate-y-1.5 hover:border-[#d4ff00]/65 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#d4ff00]/70 sm:col-span-6 sm:p-8"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#3d0b63] bg-[#3d0b63] text-[#d4ff00] transition-transform duration-200 group-hover:scale-105">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                </svg>
              </div>
              <span className="rounded-full border border-[#3d0b63] bg-[#3d0b63]/80 px-3 py-1 text-sm font-medium text-[#f4f6f9]">
                Builder Mode
              </span>
            </div>

            <h2 className="mt-6 text-lg font-bold tracking-tight text-[#f4f6f9]">
              I&apos;m a Freelancer
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#8e9bae]">
              Turn vague client messages into verified, editable briefs, linked
              deliverables, and locked scope.
            </p>

            <div className="mt-6 flex items-center justify-between border-t border-[#2e3b4e]/60 pt-4">
              <span className="text-sm font-semibold text-[#d4ff00]">
                Enter Freelancer Portal
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#3d0b63] text-[#d4ff00] transition-all duration-200 group-hover:translate-x-1.5 group-hover:bg-[#d4ff00] group-hover:text-[#120324]">
                →
              </span>
            </div>
          </button>

          {/* Client Portal Card (6 cols) */}
          <button
            type="button"
            onClick={() => {
              selectRole('client');
              setRoleChosen(true);
            }}
            className="group glass-card col-span-12 rounded-3xl p-7 text-left transition-all duration-200 hover:-translate-y-1.5 hover:border-[#d4ff00]/65 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-[#d4ff00]/70 sm:col-span-6 sm:p-8"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d4ff00]/35 bg-[#d4ff00]/10 text-[#d4ff00] transition-transform duration-200 group-hover:scale-105">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8M8 14h5m-9 6l2.4-2.4A2 2 0 017.8 17H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12.2c0 .9 1.1 1.3 1.7.7z" />
                </svg>
              </div>
              <span className="rounded-full border border-[#d4ff00]/35 bg-[#d4ff00]/10 px-3 py-1 text-sm font-medium text-[#d4ff00]">
                Guided Intake
              </span>
            </div>

            <h2 className="mt-6 text-lg font-bold tracking-tight text-[#f4f6f9]">
              I&apos;m a Client
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#8e9bae]">
              Share your vision in plain language and answer quick questions —
              no jargon, no surprises.
            </p>

            <div className="mt-6 flex items-center justify-between border-t border-[#2e3b4e]/60 pt-4">
              <span className="text-sm font-semibold text-[#d4ff00]">
                Enter Client Portal
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#d4ff00]/15 text-[#d4ff00] transition-all duration-200 group-hover:translate-x-1.5 group-hover:bg-[#d4ff00] group-hover:text-[#120324]">
                →
              </span>
            </div>
          </button>

          <p className="col-span-12 mt-2 text-sm text-[#8e9bae]">
            You can switch roles anytime inside the navigation bar.
          </p>
        </div>

        {/* Below-the-fold sandbox (not visible on initial 100vh portal screen) */}
        <div className="relative z-10 mx-auto mt-[42vh] w-full max-w-5xl pb-16">
          <InstantBriefDemo />
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative min-h-screen text-slate-100 transition-colors duration-300"
      style={{
        backgroundImage: `radial-gradient(ellipse 60% 45% at 50% 10%, rgba(${Math.round(61 + scrollRatio * 151)}, ${Math.round(11 + scrollRatio * 244)}, ${Math.round(99 - scrollRatio * 99)}, 0.16), transparent 72%)`,
      }}
    >
      <Starfield />

      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-[#2e3b4e]/60 bg-[#120324]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <a href="#top" className="group inline-flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="BriefReady logo"
              className="h-8 w-8 rounded-xl object-cover ring-1 ring-[#3d0b63]"
            />
            <span className="inline-flex flex-col">
              <span className="text-xl font-bold tracking-tight text-[#f4f6f9]">
                BriefReady
              </span>
              <span className="mt-0.5 h-0.5 w-12 rounded-full bg-gradient-to-r from-[#d4ff00] to-[#3d0b63] transition-all duration-300 group-hover:w-full" />
            </span>
          </a>

          <nav className="flex items-center gap-2.5 text-sm text-[#8e9bae] sm:gap-4">
            <Link to="/proof" className="hidden transition hover:text-[#d4ff00] md:inline">
              Proof
            </Link>
            <a href="#outcomes" className="hidden transition hover:text-[#f4f6f9] md:inline">
              {t.benefits}
            </a>
            <a href="#workflow" className="hidden transition hover:text-[#f4f6f9] md:inline">
              {t.workflow}
            </a>
            <div className="flex items-center rounded-xl border border-[#2e3b4e] bg-[#1f083b] p-0.5 backdrop-blur-md">
              <button
                type="button"
                onClick={() => selectRole('freelancer')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  role === 'freelancer'
                    ? 'bg-[#d4ff00] text-[#120324]'
                    : 'text-[#8e9bae] hover:text-[#f4f6f9]'
                }`}
              >
                {t.freelancer}
              </button>
              <button
                type="button"
                onClick={() => selectRole('client')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  role === 'client'
                    ? 'bg-[#d4ff00] text-[#120324]'
                    : 'text-[#8e9bae] hover:text-[#f4f6f9]'
                }`}
              >
                {t.client}
              </button>
            </div>
            <a
              href="#login-window"
              className="hidden rounded-xl bg-[#d4ff00] px-3.5 py-1.5 text-xs font-bold text-[#120324] shadow-[0_0_16px_rgba(212,255,0,0.3)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:inline-flex"
            >
              {t.getStarted}
            </a>
          </nav>
        </div>
      </header>

      {/* PAGE 1: The Living Quote Beam Hero (matching cosmic theme!) */}
      <section id="top" className="relative z-10">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:min-h-[calc(100vh-68px)] lg:grid-cols-12 lg:gap-12 lg:py-8">
          {/* Left: Sharp, punchy copy */}
          <div className="space-y-6 lg:col-span-5">
            <Reveal>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold tracking-widest text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.2)] backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
                {role === 'freelancer' ? 'PROOF OR ASK' : 'NO LOGIN · < 3 MIN'}
              </div>
            </Reveal>

            <Reveal delayMs={60}>
              <h1 className="text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl xl:text-[3.35rem]">
                {role === 'freelancer' ? (
                  <>
                    Stop building from
                    <br />
                    <span className="text-amber-300/80 line-through decoration-rose-400/80 decoration-2">
                      &ldquo;modern, ASAP.&rdquo;
                    </span>
                    <br />
                    <span className="text-[#d4ff00]">
                      Start with verified scope.
                    </span>
                  </>
                ) : (
                  <>
                    Share your idea.
                    <br />
                    <span className="text-[#8e9bae] line-through decoration-[#8e9bae]/80 decoration-2">
                      Long spec docs.
                    </span>
                    <br />
                    <span className="text-[#d4ff00]">
                      We&rsquo;ll ask the rest.
                    </span>
                  </>
                )}
              </h1>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-300">
                {role === 'freelancer'
                  ? 'Every requirement links to a client\u2019s exact words. Everything else gets asked\u2014never guessed.'
                  : 'Answer a few simple questions in your own words. Nothing gets assumed\u2014ever.'}
              </p>
            </Reveal>

            <Reveal delayMs={120}>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={
                    role === 'freelancer'
                      ? handleNewProject
                      : () =>
                          document
                            .getElementById('login-window')
                            ?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="inline-flex items-center justify-center rounded-xl bg-[#d4ff00] px-6 py-3 text-sm font-bold text-[#120324] shadow-[0_0_28px_rgba(212,255,0,0.35)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110"
                >
                  {role === 'freelancer'
                    ? 'Start Verified Brief \u2192'
                    : 'Open Project Link \u2192'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      role === 'freelancer'
                        ? '/dashboard'
                        : '/client',
                    )
                  }
                  className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/[0.05] px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/10"
                >
                  {role === 'freelancer' ? 'Try Live Demo' : 'Try Guided Demo'}
                </button>
              </div>
            </Reveal>
          </div>

          {/* Right: Visual Centerpiece — Living Quote Beam (Freelancer) or Instant Clarity Card (Client) */}
          <div className="lg:col-span-7">
            <Reveal delayMs={120}>
              {role === 'client' ? (
                <div className="relative">
                  <div className="pointer-events-none absolute -inset-5 hidden rounded-[2.5rem] bg-gradient-to-tr from-[#3d0b63]/55 via-[#1f083b]/35 to-[#d4ff00]/10 blur-3xl sm:block motion-reduce:hidden" />

                  <div className="relative rounded-3xl border border-[#3d0b63] bg-[#1f083b]/90 p-5 shadow-[0_24px_90px_rgba(18,3,36,0.7)] backdrop-blur-md sm:p-7">
                    {/* Header + Mini Switch */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#d4ff00]">
                        {clientTab === 'question'
                          ? 'Instant Clarity Card'
                          : 'Live Project Progress'}
                      </span>

                      <div className="flex items-center gap-1 rounded-xl border border-[#2e3b4e] bg-[#120324] p-1">
                        <button
                          type="button"
                          onClick={() => setClientTab('question')}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                            clientTab === 'question'
                              ? 'bg-[#d4ff00] text-[#120324]'
                              : 'text-[#8e9bae] hover:text-[#f4f6f9]'
                          }`}
                        >
                          1. Quick Question
                        </button>
                        <button
                          type="button"
                          onClick={() => setClientTab('progress')}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                            clientTab === 'progress'
                              ? 'bg-[#d4ff00] text-[#120324]'
                              : 'text-[#8e9bae] hover:text-[#f4f6f9]'
                          }`}
                        >
                          2. Live Progress
                        </button>
                      </div>
                    </div>

                    {clientTab === 'question' ? (
                      <div className="space-y-4">
                        {/* Step progress bar */}
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#8e9bae]">
                            <span className="font-medium text-[#d4ff00]">
                              Step 1 of 3
                            </span>
                            <span>Under 3 minutes left</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2e3b4e]/60">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r from-[#d4ff00] to-[#3d0b63] transition-all duration-300 ${
                                clientChoice ? 'w-2/3' : 'w-1/3'
                              }`}
                            />
                          </div>
                        </div>

                        {/* Quoted phrase from client */}
                        <div className="rounded-2xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-slate-300">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                            You wrote
                          </span>
                          <p className="mt-1 text-base text-white">
                            &ldquo;Launch{' '}
                            <mark className="rounded bg-amber-400/25 px-1.5 py-0.5 font-semibold text-amber-200 ring-1 ring-amber-400/60 shadow-[0_0_16px_rgba(251,191,36,0.35)]">
                              ASAP
                            </mark>
                            &rdquo;
                          </p>
                        </div>

                        {/* Plain-English Question */}
                        <div>
                          <p className="text-lg font-bold text-white sm:text-xl">
                            What exact launch date works best for you?
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Tap an option below — no guessing, no long forms.
                          </p>
                        </div>

                        {/* Interactive Choice Pills */}
                        <div className="flex flex-wrap gap-2.5">
                          <button
                            type="button"
                            onClick={() => setClientChoice('friday')}
                            className={`rounded-xl border px-4 py-2 text-sm font-semibold transition duration-200 ${
                              clientChoice === 'friday'
                                ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100 shadow-[0_0_20px_rgba(52,211,153,0.35)]'
                                : 'border-white/15 bg-white/[0.05] text-slate-100 hover:border-emerald-400/60 hover:bg-emerald-500/10'
                            }`}
                          >
                            Next Friday
                          </button>
                          <button
                            type="button"
                            onClick={() => setClientChoice('month')}
                            className={`rounded-xl border px-4 py-2 text-sm font-semibold transition duration-200 ${
                              clientChoice === 'month'
                                ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100 shadow-[0_0_20px_rgba(52,211,153,0.35)]'
                                : 'border-white/15 bg-white/[0.05] text-slate-100 hover:border-emerald-400/60 hover:bg-emerald-500/10'
                            }`}
                          >
                            End of month
                          </button>
                          <button
                            type="button"
                            onClick={() => setClientChoice('later')}
                            className={`rounded-xl border px-4 py-2 text-sm font-semibold transition duration-200 ${
                              clientChoice === 'later'
                                ? 'border-amber-300 bg-amber-500/25 text-amber-100 shadow-[0_0_20px_rgba(251,191,36,0.35)]'
                                : 'border-white/15 bg-white/[0.05] text-slate-300 hover:border-amber-400/60 hover:bg-amber-500/10'
                            }`}
                          >
                            Decide later
                          </button>
                        </div>

                        {/* Live Status Line */}
                        <div
                          className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs transition ${
                            clientChoice === 'later'
                              ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
                              : clientChoice
                                ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
                                : 'border-white/10 bg-black/35 text-slate-400'
                          }`}
                        >
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              clientChoice === 'later'
                                ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                                : clientChoice
                                  ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                                  : 'bg-slate-500'
                            }`}
                          />
                          {clientChoice === 'friday' && (
                            <span>
                              <strong>Confirmed:</strong> &ldquo;Next Friday&rdquo; saved verbatim — zero guessing.
                            </span>
                          )}
                          {clientChoice === 'month' && (
                            <span>
                              <strong>Confirmed:</strong> &ldquo;End of month&rdquo; saved verbatim — zero guessing.
                            </span>
                          )}
                          {clientChoice === 'later' && (
                            <span>
                              <strong>Deferred:</strong> Marked &ldquo;Decide later&rdquo; so kickoff keeps moving.
                            </span>
                          )}
                          {!clientChoice && (
                            <span>
                              Click an answer above to see how BriefReady confirms your words.
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <p className="text-xs text-slate-400">
                          Track your project live anytime — no more chasing email updates.
                        </p>
                        {[
                          {
                            title: 'Design homepage & layout',
                            status: 'Done',
                            dot: 'bg-[#d4ff00] shadow-[0_0_8px_#d4ff00]',
                            badge: 'border-[#d4ff00] bg-[#d4ff00] text-[#120324]',
                          },
                          {
                            title: 'Build contact form',
                            status: 'In progress',
                            dot: 'bg-[#f4f6f9] shadow-[0_0_8px_#f4f6f9]',
                            badge: 'border-[#3d0b63] bg-[#3d0b63] text-[#f4f6f9]',
                          },
                          {
                            title: 'Confirm final launch date',
                            status: 'Waiting on you',
                            dot: 'bg-amber-400 shadow-[0_0_8px_#fbbf24]',
                            badge: 'border-amber-400/30 bg-amber-500/15 text-amber-200',
                          },
                        ].map((item) => (
                          <div
                            key={item.title}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.dot}`} />
                              <span className="text-sm font-medium text-white">
                                {item.title}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${item.badge}`}
                            >
                              {item.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
              <div className="relative">
                {/* Ambient cosmic glow */}
                <div className="pointer-events-none absolute -inset-5 hidden rounded-[2.5rem] bg-gradient-to-tr from-[#d4ff00]/12 via-[#3d0b63]/45 to-[#1f083b]/35 blur-3xl sm:block motion-reduce:hidden" />

                <div className="relative rounded-3xl border border-white/15 bg-black/25 p-5 shadow-[0_24px_90px_rgba(0,0,0,0.4)] backdrop-blur-md sm:p-7">
                  {/* Top Switch */}
                  <div className="flex items-center justify-between gap-2 pb-5">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-slate-300">
                      {beamTab === 'gatekeeper'
                        ? 'Living Quote Beam'
                        : 'Scope Creep Shield'}
                    </span>

                    <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-black/35 p-1">
                      <button
                        type="button"
                        onClick={() => setBeamTab('gatekeeper')}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                          beamTab === 'gatekeeper'
                            ? 'bg-emerald-500/30 text-emerald-100 ring-1 ring-emerald-400/50'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Gatekeeper
                      </button>
                      <button
                        type="button"
                        onClick={() => setBeamTab('shield')}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                          beamTab === 'shield'
                            ? 'bg-amber-500/30 text-amber-100 ring-1 ring-amber-400/50'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Scope Shield
                      </button>
                    </div>
                  </div>

                  {beamTab === 'gatekeeper' ? (
                    <div ref={beamContainerRef} className="relative">
                      {/* Dynamic SVG Connectors measured via refs + getBoundingClientRect() */}
                      {beamPaths.width > 0 && (
                        <svg
                          width={beamPaths.width}
                          height={beamPaths.height}
                          viewBox={`0 0 ${beamPaths.width} ${beamPaths.height}`}
                          className="pointer-events-none absolute inset-0 z-10 hidden overflow-visible sm:block"
                          aria-hidden="true"
                        >
                          <defs>
                            <filter id="glowEmerald" x="-50%" y="-50%" width="200%" height="200%">
                              <feGaussianBlur stdDeviation="3.5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>
                            <filter id="glowAmber" x="-50%" y="-50%" width="200%" height="200%">
                              <feGaussianBlur stdDeviation="3.5" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>
                            <filter id="glowRose" x="-50%" y="-50%" width="200%" height="200%">
                              <feGaussianBlur stdDeviation="3" result="blur" />
                              <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                              </feMerge>
                            </filter>
                          </defs>

                          {/* Green curve: bottom-center of "5-page" -> top-center of CONFIRMED card */}
                          {beamPaths.pages && (
                            <path
                              d={beamPaths.pages}
                              fill="none"
                              stroke="#34d399"
                              strokeWidth={beamFocus === 'pages' ? 2.6 : 1.5}
                              strokeOpacity={beamFocus === 'pages' ? 1 : 0.35}
                              filter={beamFocus === 'pages' ? 'url(#glowEmerald)' : undefined}
                              className="transition-all duration-200"
                            />
                          )}
                          {beamPaths.pagesStart && (
                            <circle
                              cx={beamPaths.pagesStart.x}
                              cy={beamPaths.pagesStart.y}
                              r={beamFocus === 'pages' ? 4 : 2.5}
                              fill="#34d399"
                              fillOpacity={beamFocus === 'pages' ? 1 : 0.6}
                              filter={beamFocus === 'pages' ? 'url(#glowEmerald)' : undefined}
                            />
                          )}

                          {/* Amber curve: bottom-center of "ASAP" -> top-center of UNCLEAR card */}
                          {beamPaths.asap && (
                            <path
                              d={beamPaths.asap}
                              fill="none"
                              stroke="#fbbf24"
                              strokeWidth={beamFocus === 'asap' ? 2.6 : 1.5}
                              strokeOpacity={beamFocus === 'asap' ? 1 : 0.35}
                              filter={beamFocus === 'asap' ? 'url(#glowAmber)' : undefined}
                              className="transition-all duration-200"
                            />
                          )}
                          {beamPaths.asapStart && (
                            <circle
                              cx={beamPaths.asapStart.x}
                              cy={beamPaths.asapStart.y}
                              r={beamFocus === 'asap' ? 4 : 2.5}
                              fill="#fbbf24"
                              fillOpacity={beamFocus === 'asap' ? 1 : 0.6}
                              filter={beamFocus === 'asap' ? 'url(#glowAmber)' : undefined}
                            />
                          )}

                          {/* Red dashed curve: bottom-center of "pages later" -> top-center of MISSING card */}
                          {beamPaths.missing && (
                            <path
                              d={beamPaths.missing}
                              fill="none"
                              stroke="#fb7185"
                              strokeWidth={beamFocus === 'missing' ? 2.6 : 1.5}
                              strokeDasharray="5 5"
                              strokeOpacity={beamFocus === 'missing' ? 1 : 0.35}
                              filter={beamFocus === 'missing' ? 'url(#glowRose)' : undefined}
                              className="transition-all duration-200"
                            />
                          )}
                          {beamPaths.missingStart && (
                            <circle
                              cx={beamPaths.missingStart.x}
                              cy={beamPaths.missingStart.y}
                              r={beamFocus === 'missing' ? 4 : 2.5}
                              fill="#fb7185"
                              fillOpacity={beamFocus === 'missing' ? 1 : 0.6}
                              filter={beamFocus === 'missing' ? 'url(#glowRose)' : undefined}
                            />
                          )}
                        </svg>
                      )}

                      {/* Single Balanced Client Message Bubble */}
                      <div className="relative z-0 rounded-2xl border border-white/15 bg-black/30 px-5 py-4 text-center text-[15px] leading-relaxed text-white sm:text-base">
                        &ldquo;Build a{' '}
                        <mark
                          ref={pagesWordRef}
                          onMouseEnter={() => setBeamFocus('pages')}
                          onClick={() => setBeamFocus('pages')}
                          className={`cursor-pointer rounded px-1.5 py-0.5 font-semibold transition duration-200 ${
                            beamFocus === 'pages'
                              ? 'bg-emerald-400/30 text-emerald-100 ring-1 ring-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.55)]'
                              : 'bg-emerald-400/15 text-emerald-200'
                          }`}
                        >
                          5-page site
                        </mark>
                        , launch{' '}
                        <mark
                          ref={asapWordRef}
                          onMouseEnter={() => setBeamFocus('asap')}
                          onClick={() => setBeamFocus('asap')}
                          className={`cursor-pointer rounded px-1.5 py-0.5 font-semibold transition duration-200 ${
                            beamFocus === 'asap'
                              ? 'bg-amber-400/30 text-amber-100 ring-1 ring-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.55)]'
                              : 'bg-amber-400/15 text-amber-200'
                          }`}
                        >
                          ASAP
                        </mark>
                        , and I&rsquo;ll send{' '}
                        <mark
                          ref={missingWordRef}
                          onMouseEnter={() => setBeamFocus('missing')}
                          onClick={() => setBeamFocus('missing')}
                          className={`cursor-pointer rounded px-1.5 py-0.5 font-semibold transition duration-200 ${
                            beamFocus === 'missing'
                              ? 'bg-rose-400/30 text-rose-100 ring-1 ring-rose-300 shadow-[0_0_20px_rgba(251,113,133,0.55)]'
                              : 'bg-rose-400/15 text-rose-200'
                          }`}
                        >
                          pages later
                        </mark>
                        .&rdquo;
                      </div>

                      {/* Spacer for dynamic SVG curves */}
                      <div className="h-6 sm:h-16" aria-hidden="true" />

                      {/* 3 Aligned Translucent Proof Nodes */}
                      <div className="relative z-20 grid gap-3 sm:grid-cols-3">
                        <button
                          ref={confirmedCardRef}
                          type="button"
                          onMouseEnter={() => setBeamFocus('pages')}
                          onClick={() => setBeamFocus('pages')}
                          className={`rounded-2xl border p-4 text-left backdrop-blur-md transition duration-200 ${
                            beamFocus === 'pages'
                              ? 'border-emerald-400/70 bg-emerald-500/[0.14] shadow-[0_0_28px_rgba(52,211,153,0.3)]'
                              : 'border-emerald-400/20 bg-emerald-500/[0.04] hover:border-emerald-400/45'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                              Confirmed
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-bold text-white">
                            5 pages
                          </p>
                          <p className="mt-1 text-[11px] text-emerald-200/80">
                            Exact quote linked
                          </p>
                        </button>

                        <button
                          ref={unclearCardRef}
                          type="button"
                          onMouseEnter={() => setBeamFocus('asap')}
                          onClick={() => setBeamFocus('asap')}
                          className={`rounded-2xl border p-4 text-left backdrop-blur-md transition duration-200 ${
                            beamFocus === 'asap'
                              ? 'border-amber-400/70 bg-amber-500/[0.14] shadow-[0_0_28px_rgba(251,191,36,0.3)]'
                              : 'border-amber-400/20 bg-amber-500/[0.04] hover:border-amber-400/45'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_10px_#fbbf24]" />
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              Unclear
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-bold text-white">
                            &ldquo;ASAP&rdquo;
                          </p>
                          <p className="mt-1 text-[11px] text-amber-200/80">
                            Asks: Exact date?
                          </p>
                        </button>

                        <button
                          ref={missingCardRef}
                          type="button"
                          onMouseEnter={() => setBeamFocus('missing')}
                          onClick={() => setBeamFocus('missing')}
                          className={`rounded-2xl border border-dashed p-4 text-left backdrop-blur-md transition duration-200 ${
                            beamFocus === 'missing'
                              ? 'border-rose-400/70 bg-rose-500/[0.14] shadow-[0_0_28px_rgba(251,113,133,0.28)]'
                              : 'border-rose-400/30 bg-rose-500/[0.04] hover:border-rose-400/55'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full bg-rose-400 shadow-[0_0_10px_#fb7185]" />
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-rose-300">
                              Missing
                            </span>
                          </div>
                          <p className="mt-2 text-sm font-bold text-white">
                            Page names
                          </p>
                          <p className="mt-1 text-[11px] text-rose-200/80">
                            Not supplied yet
                          </p>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Frozen Brief v1 */}
                      <div className="flex items-center justify-between rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-5 py-4 shadow-[0_0_28px_rgba(52,211,153,0.12)]">
                        <div>
                          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                            Brief v1 · Frozen
                          </p>
                          <p className="mt-1 text-sm font-semibold text-white">
                            5 pages · Contact form · Confirmed launch date
                          </p>
                        </div>
                        <span className="rounded-full border border-emerald-400/30 bg-emerald-400/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                          Locked
                        </span>
                      </div>

                      {/* Incoming Scope Creep */}
                      <div className="rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/15 to-rose-500/15 p-5 shadow-[0_0_32px_rgba(251,191,36,0.15)]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-200">
                            Incoming client message
                          </span>
                          <span className="rounded-full border border-rose-400/40 bg-rose-500/25 px-2.5 py-0.5 font-mono text-[10px] font-bold text-rose-100">
                            + PHASE 2 ADDITION
                          </span>
                        </div>
                        <p className="mt-3 text-lg font-semibold text-white">
                          &ldquo;Also add online booking.&rdquo;
                        </p>
                        <p className="mt-2 text-xs text-amber-100/80">
                          Flagged outside frozen Brief v1 — estimate &amp; approve before building.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              )}
            </Reveal>
          </div>
        </div>
      </section>

      {/* PAGE 2: Role-Specific Benefits + Interactive 6-Step Workflow */}
      <section id="outcomes" className="relative z-10 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-wider text-[#d4ff00]">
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
            <p className="text-xs font-bold uppercase tracking-wider text-[#d4ff00]">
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
                        ? 'border-[#d4ff00]/65 bg-[#1f083b] shadow-[0_0_28px_rgba(212,255,0,0.18)]'
                        : 'border-[#2e3b4e] bg-[#1f083b]/65 hover:border-[#3d0b63]'
                    }`}
                  >
                    <div>
                      <span className="inline-block rounded-md border border-[#3d0b63] bg-[#3d0b63]/75 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#d4ff00]">
                        {item.step}
                      </span>
                      <h3 className="mt-3 text-base font-bold text-[#f4f6f9]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#8e9bae]">
                        {item.desc}
                      </p>
                    </div>
                    {isSelected && (
                      <p className="mt-3 rounded-lg border border-[#d4ff00]/35 bg-[#3d0b63]/55 px-2.5 py-1.5 text-xs text-[#f4f6f9]">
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
              <span className="inline-block rounded-full border border-[#3d0b63] bg-[#1f083b] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#d4ff00] backdrop-blur-md">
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
            <div className="rounded-2xl border border-[#3d0b63] bg-[#1f083b]/85 p-6 shadow-[0_0_50px_rgba(61,11,99,0.45)] backdrop-blur-xl sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-[#f4f6f9]">
                    {role === 'freelancer'
                      ? t.freelancerSignIn
                      : t.clientSignIn}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#8e9bae]">
                    {role === 'freelancer'
                      ? t.freelancerSignInSub
                      : t.clientSignInSub}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fillDemo}
                  className="rounded-lg border border-[#2e3b4e] bg-[#120324] px-2.5 py-1 text-[11px] font-medium text-[#d4ff00] backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-[#d4ff00]/60"
                >
                  {t.fillDemo}
                </button>
              </div>

              {/* Role Switcher */}
              <div
                role="tablist"
                aria-label="Select your role"
                className="mt-5 grid grid-cols-2 rounded-xl border border-[#2e3b4e] bg-[#120324] p-1 backdrop-blur-md"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === 'freelancer'}
                  onClick={() => selectRole('freelancer')}
                  className={`rounded-lg py-2 text-xs font-semibold transition duration-200 ${
                    role === 'freelancer'
                      ? 'bg-[#d4ff00] text-[#120324] shadow-[0_0_16px_rgba(212,255,0,0.28)]'
                      : 'text-[#8e9bae] hover:text-[#f4f6f9]'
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
                      ? 'bg-[#d4ff00] text-[#120324] shadow-[0_0_16px_rgba(212,255,0,0.28)]'
                      : 'text-[#8e9bae] hover:text-[#f4f6f9]'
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
                    className="mt-1.5 w-full rounded-xl border border-[#2e3b4e] bg-[#120324] px-3.5 py-2.5 text-sm text-[#f4f6f9] placeholder:text-[#8e9bae] backdrop-blur-md focus:border-[#d4ff00] focus:outline-none focus:ring-2 focus:ring-[#d4ff00]/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="token-input"
                    className="block text-xs font-medium text-[#f4f6f9]"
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
                    className="mt-1.5 w-full rounded-xl border border-[#2e3b4e] bg-[#120324] px-3.5 py-2.5 text-sm text-[#f4f6f9] placeholder:text-[#8e9bae] backdrop-blur-md focus:border-[#d4ff00] focus:outline-none focus:ring-2 focus:ring-[#d4ff00]/25"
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
                  className="w-full rounded-xl bg-[#d4ff00] px-4 py-3 text-sm font-bold text-[#120324] shadow-[0_0_24px_rgba(212,255,0,0.3)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting
                    ? t.opening
                    : role === 'freelancer'
                      ? t.openWorkspaceBtn
                      : t.openIntakeBtn}
                </button>
              </form>

              <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                <p className="text-center text-[11px] text-slate-400">
                  Optional cloud sync
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={submitting || !isFirebaseConfigured}
                    onClick={async () => {
                      setFormError(null);
                      setSubmitting(true);
                      try {
                        await signInWithGoogle();
                        navigate(role === 'freelancer' ? '/dashboard' : '/client');
                      } catch (err) {
                        setFormError(
                          err instanceof Error ? err.message : 'Google sign-in failed.',
                        );
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/10 disabled:opacity-50"
                  >
                    Continue with Google
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !isFirebaseConfigured}
                    onClick={async () => {
                      setFormError(null);
                      setSubmitting(true);
                      try {
                        await signInWithApple();
                        navigate(role === 'freelancer' ? '/dashboard' : '/client');
                      } catch (err) {
                        setFormError(
                          err instanceof Error ? err.message : 'Apple sign-in failed.',
                        );
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/10 disabled:opacity-50"
                  >
                    Continue with Apple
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
        className="fixed right-5 bottom-20 z-30 inline-flex items-center gap-1.5 rounded-full bg-[#d4ff00] px-4 py-2 text-xs font-bold text-[#120324] shadow-[0_0_20px_rgba(212,255,0,0.35)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110"
      >
        {nearBottom ? t.backToTop : t.scrollToGetStarted}
      </button>

      <footer className="relative z-10 py-8 text-center text-xs text-slate-500">
        {t.footerText}
      </footer>
    </div>
  );
}
