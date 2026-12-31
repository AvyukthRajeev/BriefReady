import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ApprovalReceipt, FrozenScopeSnapshot } from '../../api/_lib/receipt.ts';

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const k of Object.keys(obj).sort()) sorted[k] = sortDeep(obj[k]);
    return sorted;
  }
  return value;
}

async function sha256Browser(snapshot: FrozenScopeSnapshot): Promise<string> {
  const text = JSON.stringify(sortDeep(snapshot));
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default function Verify() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState<ApprovalReceipt | null>(null);
  const [recomputedHash, setRecomputedHash] = useState<string | null>(null);
  const [acceptedInfo, setAcceptedInfo] = useState<{ acceptedAt: string; hash: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) {
        setError('Missing receipt ID.');
        setLoading(false);
        return;
      }

      // Check local demo receipts first, then server /api/verify
      try {
        const raw = localStorage.getItem('briefready_receipts_v1');
        if (raw) {
          const map = JSON.parse(raw) as Record<string, ApprovalReceipt>;
          if (map[id]) {
            const hash = await sha256Browser(map[id].snapshot);
            if (active) {
              setReceipt(map[id]);
              setRecomputedHash(hash);
              setLoading(false);
            }
            return;
          }
        }
      } catch {
        // Ignore storage errors
      }

      try {
        const res = await fetch(`/api/verify?id=${encodeURIComponent(id)}`);
        if (res.ok) {
          const data = (await res.json()) as {
            id: string;
            approvedAt: string;
            scopeHash: string;
            snapshot: FrozenScopeSnapshot;
          };
          const hash = await sha256Browser(data.snapshot);
          if (active) {
            setReceipt({
              id: data.id,
              sessionId: data.snapshot.sessionId,
              approverName: 'Verified Sign-off',
              approvedAt: data.approvedAt,
              scopeHash: data.scopeHash,
              snapshot: data.snapshot,
            });
            setRecomputedHash(hash);
            try {
              const accRaw = localStorage.getItem(`briefready_receipt_accept_${data.id}`);
              if (accRaw) setAcceptedInfo(JSON.parse(accRaw) as { acceptedAt: string; hash: string });
            } catch {
              // Ignore
            }
            setLoading(false);
          }
          return;
        }
      } catch {
        // Network error
      }

      if (active) {
        setError('Receipt not found.');
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const matches = Boolean(receipt && recomputedHash && receipt.scopeHash === recomputedHash);

  return (
    <div className="relative z-10 min-h-screen text-[#f4f6f9]">
      <header className="border-b border-[#2e3b4e]/60 bg-[#120324]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-extrabold text-[#f4f6f9]">
            <img
              src="/logo.jpg"
              alt="BriefReady logo"
              className="h-8 w-8 rounded-xl object-cover ring-1 ring-[#3d0b63]"
            />
            BriefReady
          </Link>
          <span className="rounded-full border border-[#3d0b63] bg-[#1f083b] px-3 py-1 text-[11px] font-semibold text-[#8e9bae]">
            Tamper-evident Scope Receipt (SHA-256)
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {loading ? (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-[#8e9bae]">
            Verifying SHA-256 scope receipt…
          </div>
        ) : error || !receipt ? (
          <div className="glass-card rounded-3xl p-8 text-center">
            <h1 className="text-xl font-bold text-[#f4f6f9]">Receipt Unavailable</h1>
            <p className="mt-2 text-sm text-[#8e9bae]">{error ?? 'Not found.'}</p>
            <Link to="/" className="btn-premium mt-5 inline-block rounded-xl px-5 py-2.5 text-sm">
              Back to Home
            </Link>
          </div>
        ) : (
          <div data-testid="verify-receipt-card" className="glass-card space-y-6 rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-[#8e9bae]">
                  Receipt ID: {receipt.id}
                </p>
                <h1 className="mt-1 text-2xl font-bold text-[#f4f6f9]">
                  Tamper-evident Scope Receipt (SHA-256)
                </h1>
                <p className="mt-1 text-xs text-[#8e9bae]">
                  It shows content changes, not who agreed.
                </p>
              </div>
              <span
                data-testid="verify-match-badge"
                className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                  matches
                    ? 'bg-[#d4ff00] text-[#120324]'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-400/50'
                }`}
              >
                {matches ? 'Matches' : 'Does not match'}
              </span>
            </div>

            <div className="grid gap-3 rounded-2xl border border-[#2e3b4e] bg-[#120324]/85 p-4 text-xs">
              <div>
                <span className="text-[#8e9bae]">Approved At: </span>
                <span className="font-mono text-[#f4f6f9]">{receipt.approvedAt}</span>
              </div>
              <div className="break-all">
                <span className="text-[#8e9bae]">Stored SHA-256: </span>
                <span className="font-mono text-[#d4ff00]">{receipt.scopeHash}</span>
              </div>
              <div className="break-all">
                <span className="text-[#8e9bae]">Recomputed SHA-256: </span>
                <span className="font-mono text-[#f4f6f9]">{recomputedHash}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2e3b4e]/60 pt-2">
                {acceptedInfo && acceptedInfo.hash === receipt.scopeHash ? (
                  <span className="text-[#d4ff00]">
                    Client acceptance recorded against hash at {acceptedInfo.acceptedAt}
                  </span>
                ) : (
                  <span className="text-[#8e9bae]">Client acceptance not yet recorded</span>
                )}
                {matches && !acceptedInfo && (
                  <button
                    type="button"
                    data-testid="record-client-acceptance-btn"
                    onClick={() => {
                      const entry = {
                        acceptedAt: new Date().toISOString(),
                        hash: receipt.scopeHash,
                      };
                      try {
                        localStorage.setItem(
                          `briefready_receipt_accept_${receipt.id}`,
                          JSON.stringify(entry),
                        );
                      } catch {
                        // Ignore
                      }
                      setAcceptedInfo(entry);
                    }}
                    className="btn-premium rounded-lg px-3 py-1.5 text-xs"
                  >
                    Accept Scope Receipt
                  </button>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-bold text-[#d4ff00]">
                Confirmed Scope ({receipt.snapshot.confirmedItems.length})
              </h2>
              <ul className="mt-2 space-y-2 text-xs">
                {receipt.snapshot.confirmedItems.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-[#3d0b63] bg-[#120324]/80 p-3"
                  >
                    <p className="font-semibold text-[#f4f6f9]">{item.value}</p>
                    {item.exactQuote && (
                      <p className="mt-1 italic text-[#8e9bae]">
                        &ldquo;{item.exactQuote}&rdquo;
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-sm font-bold text-[#8e9bae]">
                Unresolved at lock ({receipt.snapshot.unresolvedAtLock.length})
              </h2>
              <ul className="mt-2 space-y-2 text-xs">
                {receipt.snapshot.unresolvedAtLock.length === 0 ? (
                  <li className="text-[#8e9bae]">None.</li>
                ) : (
                  receipt.snapshot.unresolvedAtLock.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-[#2e3b4e] bg-[#120324]/80 p-3 text-[#8e9bae]"
                    >
                      {item.value}
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
