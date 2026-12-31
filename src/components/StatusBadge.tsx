import type { RequirementCategory, Status } from '../../shared/types.ts';

const STATUS_STYLES: Record<Status, { label: string; dot: string; className: string }> = {
  CONFIRMED: {
    label: 'Confirmed',
    dot: 'bg-[#64e9f5] shadow-[0_0_8px_rgba(100,233,245,0.8)]',
    className: 'bg-[#64e9f5]/10 text-[#64e9f5] border-[#64e9f5]/30',
  },
  UNCLEAR: {
    label: 'Unclear',
    dot: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]',
    className: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
  },
  MISSING: {
    label: 'Missing',
    dot: 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.7)]',
    className: 'bg-rose-400/10 text-rose-300 border-rose-400/30',
  },
  UNVERIFIED: {
    label: 'Unverified',
    dot: 'bg-[#a855f7]',
    className: 'bg-[#7828c8]/15 text-[#c084fc] border-[#a855f7]/30',
  },
  CLARIFIED_PENDING_REVIEW: {
    label: 'Clarified – needs review',
    dot: 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.75)]',
    className: 'bg-sky-400/10 text-sky-300 border-sky-400/35',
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${style.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function CategoryTag({ category }: { category: RequirementCategory }) {
  return (
    <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#a5a0ae]">
      {CATEGORY_LABELS[category]}
    </span>
  );
}
