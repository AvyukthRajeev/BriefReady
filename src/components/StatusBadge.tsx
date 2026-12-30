import type { RequirementCategory, Status } from '../../shared/types.ts';

const STATUS_STYLES: Record<Status, { label: string; dot: string; className: string }> = {
  CONFIRMED: {
    label: 'Confirmed',
    dot: 'bg-emerald-400',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  UNCLEAR: {
    label: 'Unclear',
    dot: 'bg-amber-400',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  MISSING: {
    label: 'Missing',
    dot: 'bg-rose-400',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  UNVERIFIED: {
    label: 'Unverified',
    dot: 'bg-slate-400',
    className: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
};

const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  pages: 'Pages',
  feature: 'Feature',
  content: 'Content',
  deadline: 'Deadline',
  design: 'Design',
  acceptance: 'Acceptance',
};

export function StatusBadge({ status }: { status: Status }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${style.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function CategoryTag({ category }: { category: RequirementCategory }) {
  return (
    <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-slate-300">
      {CATEGORY_LABELS[category]}
    </span>
  );
}
