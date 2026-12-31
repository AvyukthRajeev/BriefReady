import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Session } from '../../shared/types.ts';
import { Starfield } from '../components/Starfield.tsx';
import { cloneSampleSession } from '../mocks/sampleSession.ts';

export default function Progress() {
  const { token } = useParams();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      if (token && token !== 'demo-progress') {
        try {
          const res = await fetch(`/api/session?token=${encodeURIComponent(token)}`);
          if (res.ok) {
            const data = (await res.json()) as { session?: Session };
            if (active && data.session) {
              setSession(data.session);
              setLoading(false);
              return;
            }
          }
        } catch {
          // Fall back to sample session for local preview/offline demo
        }
      }
      if (active) {
        setSession(cloneSampleSession());
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [token]);

  const stats = useMemo(() => {
    if (!session) {
      return { done: 0, total: 0, percent: 0, confirmed: 0, unclear: 0, missing: 0 };
    }
    const total = session.tasks.length;
    const done = session.tasks.filter((t) => t.state === 'done').length;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    const confirmed = session.requirements.filter((r) => r.status === 'CONFIRMED').length;
    const unclear = session.requirements.filter((r) => r.status === 'UNCLEAR').length;
    const missing = session.requirements.filter((r) => r.status === 'MISSING').length;
    return { done, total, percent, confirmed, unclear, missing };
  }, [session]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="relative min-h-screen text-slate-100 antialiased">
      <Starfield />

      <header className="relative z-10 border-b border-white/10 bg-[#0c0e0d]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link to="/" className="text-lg font-bold tracking-tight text-white">
            BriefReady
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
              Read-only view
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
            >
              {copied ? 'Link copied!' : 'Copy share link'}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-black/30 p-8 text-center text-sm text-slate-300 backdrop-blur-md">
            Loading live project progress…
          </div>
        ) : !session ? (
          <div className="rounded-2xl border border-white/10 bg-black/30 p-8 text-center text-sm text-slate-300 backdrop-blur-md">
            Session not found.
          </div>
        ) : (
          <>
            <section className="rounded-3xl border border-white/15 bg-black/30 p-6 backdrop-blur-xl sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
                    Live Project Progress
                  </p>
                  <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                    {stats.percent}% complete
                  </h1>
                </div>
                <span className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-semibold capitalize text-slate-200">
                  Stage: {session.stage}
                </span>
              </div>

              <div
                role="progressbar"
                aria-valuenow={stats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-5 h-3 w-full overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#64E9F5] via-[#A855F7] to-[#7828C8] transition-all duration-300"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-3">
                  <p className="text-xl font-bold text-emerald-300">{stats.confirmed}</p>
                  <p className="text-[11px] text-slate-300">Confirmed</p>
                </div>
                <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3">
                  <p className="text-xl font-bold text-amber-300">{stats.unclear}</p>
                  <p className="text-[11px] text-slate-300">Unclear</p>
                </div>
                <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 p-3">
                  <p className="text-xl font-bold text-rose-300">{stats.missing}</p>
                  <p className="text-[11px] text-slate-300">Missing</p>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-white/15 bg-black/30 p-6 backdrop-blur-xl sm:p-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">
                  Deliverables checklist
                </h2>
                <span className="text-xs font-medium text-slate-400">
                  {stats.done}/{stats.total} done
                </span>
              </div>

              {session.tasks.length === 0 ? (
                <p className="mt-4 text-sm text-slate-400">
                  Tasks will appear here once generated from confirmed requirements.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {session.tasks.map((task) => {
                    const style =
                      task.state === 'done'
                        ? {
                            dot: 'bg-emerald-400 shadow-[0_0_8px_#34d399]',
                            badge: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200',
                            label: 'Done',
                          }
                        : task.state === 'doing'
                          ? {
                              dot: 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]',
                              badge: 'border-cyan-400/30 bg-cyan-500/15 text-cyan-200',
                              label: 'In progress',
                            }
                          : {
                              dot: 'bg-slate-400',
                              badge: 'border-white/15 bg-white/5 text-slate-300',
                              label: 'To do',
                            };

                    return (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                          <span
                            className={`text-sm ${
                              task.state === 'done'
                                ? 'text-slate-400 line-through'
                                : 'text-white'
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}
                        >
                          {style.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
