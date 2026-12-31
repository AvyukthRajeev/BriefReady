import type { RequirementCategory, Status } from '../../shared/types.ts';

const STATUS_STYLES: Record<Status, { label: string; dot: string; className: string }> = {
  CONFIRMED: {
    label: 'Confirmed',
    dot: 'bg-white',
    className: 'bg-white/15 text-white border-white/35',
  },
  UNCLEAR: {
    label: 'Unclear',
    dot: 'bg-neutral-300',
    className: 'bg-white/[0.08] text-neutral-200 border-white/25',
  },
  MISSING: {
    label: 'Missing',
    dot: 'bg-neutral-500',
    className: 'bg-black/60 text-neutral-300 border-white/20 border-dashed',
  },
  UNVERIFIED: {
    label: 'Unverified',
    dot: 'bg-neutral-600',
    className: 'bg-black/40 text-neutral-400 border-white/15',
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
    <span className="inline-flex items-center rounded-md border border-white/15 bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium text-neutral-300">
      {CATEGORY_LABELS[category]}
    </span>
  );
}
