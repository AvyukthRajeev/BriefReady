interface StatePanelProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function LoadingState({ label = 'Loading session…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-2xl border border-white/12 bg-white/[0.04] px-6 py-14 text-center backdrop-blur-xl"
    >
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-pink-400" />
      <p className="mt-4 text-sm font-medium text-slate-300">{label}</p>
    </div>
  );
}

export function ErrorState({ title, description, actionLabel = 'Try again', onAction }: StatePanelProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-6 py-8 text-center backdrop-blur-xl"
    >
      <h2 className="text-base font-semibold text-rose-200">{title}</h2>
      <p className="mt-1.5 text-sm text-rose-300/90">{description}</p>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center rounded-xl border border-rose-400/40 bg-rose-500/20 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-500/30"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }: StatePanelProps) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-6 py-10 text-center backdrop-blur-xl">
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <p className="mt-1 text-sm text-slate-400">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center rounded-xl border border-pink-500/45 bg-white/[0.08] px-4 py-2 text-sm font-medium text-white transition hover:bg-pink-500/25"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
