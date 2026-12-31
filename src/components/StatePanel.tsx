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
      className="glass-card rounded-2xl p-6"
    >
      <div className="flex items-center gap-3">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/15 border-t-white" />
        <p className="text-sm font-medium text-neutral-300">{label}</p>
      </div>
      <div className="mt-5 space-y-3">
        <div className="h-3 w-3/4 animate-pulse rounded-full bg-white/10" />
        <div className="h-3 w-1/2 animate-pulse rounded-full bg-white/10" />
        <div className="h-20 w-full animate-pulse rounded-xl bg-white/[0.06]" />
      </div>
    </div>
  );
}

export function ErrorState({ title, description, actionLabel = 'Try again', onAction }: StatePanelProps) {
  return (
    <div
      role="alert"
      className="glass-card rounded-2xl border-white/30 px-6 py-8 text-center"
    >
      <h2 className="text-base font-semibold text-white">{title}</h2>
      <p className="mt-1.5 text-sm text-neutral-300">{description}</p>
      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-premium mt-5 inline-flex items-center rounded-xl px-4 py-2 text-sm font-medium"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }: StatePanelProps) {
  return (
    <div className="rounded-2xl border border-dashed border-white/20 bg-white/[0.02] px-6 py-10 text-center backdrop-blur-xl">
      <h3 className="text-sm font-semibold text-neutral-200">{title}</h3>
      <p className="mt-1 text-sm text-neutral-400">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-premium mt-4 inline-flex items-center rounded-xl px-4 py-2 text-sm font-medium"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
