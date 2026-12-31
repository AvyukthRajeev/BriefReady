import type { RequirementCategory, Status } from '../../shared/types.ts';

const STATUS_STYLES: Record<Status, { label: string; dot: string; className: string }> = {
  CONFIRMED: {
    label: 'Confirmed',
    dot: 'bg-[#81b29a]',
    className: 'bg-[#81b29a]/12 text-[#b8d8c8] border-[#81b29a]/35',
  },
  UNCLEAR: {
    label: 'Unclear',
    dot: 'bg-[#d4a373]',
    className: 'bg-[#d4a373]/12 text-[#e8c6a3] border-[#d4a373]/35',
  },
  MISSING: {
    label: 'Missing',
    dot: 'bg-[#e07a5f]',
    className: 'bg-[#e07a5f]/12 text-[#f2a692] border-[#e07a5f]/35',
  },
  UNVERIFIED: {
    label: 'Unverified',
    dot: 'bg-[#8f8a82]',
    className: 'bg-white/[0.06] text-[#c8c3ba] border-white/15',
  },
  CLARIFIED_PENDING_REVIEW: {
    label: 'Clarified – needs review',
    dot: 'bg-[#d4a373]',
    className: 'bg-[#d4a373]/14 text-[#f2efe9] border-[#d4a373]/40',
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
    <span className="inline-flex items-center rounded-md border border-[#f2efe9]/10 bg-[#f2efe9]/[0.04] px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#b5b0a6]">
      {CATEGORY_LABELS[category]}
    </span>
  );
}
