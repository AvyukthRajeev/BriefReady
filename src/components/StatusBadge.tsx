import type { RequirementCategory, Status } from '../../shared/types.ts';

const STATUS_STYLES: Record<Status, { label: string; dot: string; className: string }> = {
  CONFIRMED: {
    label: 'Confirmed',
    dot: 'bg-[#38e1f5] shadow-[0_0_8px_rgba(56,225,245,0.9)]',
    className: 'bg-[#38e1f5]/15 text-[#38e1f5] border-[#38e1f5]/45',
  },
  UNCLEAR: {
    label: 'Unclear',
    dot: 'bg-[#a855f7] shadow-[0_0_8px_rgba(168,85,247,0.9)]',
    className: 'bg-[#a855f7]/15 text-[#d8b4fe] border-[#a855f7]/45',
  },
  MISSING: {
    label: 'Missing',
    dot: 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.9)]',
    className: 'bg-rose-500/15 text-rose-300 border-rose-400/45',
  },
  UNVERIFIED: {
    label: 'Unverified',
    dot: 'bg-violet-400',
    className: 'bg-violet-500/15 text-violet-200 border-violet-400/35',
  },
  CLARIFIED_PENDING_REVIEW: {
    label: 'Clarified – needs review',
    dot: 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)]',
    className: 'bg-sky-500/15 text-sky-200 border-sky-400/40',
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
    <span className="inline-flex items-center rounded-md border border-[#a855f7]/30 bg-[#7c3aed]/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#d4d0e0]">
      {CATEGORY_LABELS[category]}
    </span>
  );
}
