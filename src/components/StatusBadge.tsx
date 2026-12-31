import type { RequirementCategory, Status } from '../../shared/types.ts';

const STATUS_STYLES: Record<Status, { label: string; dot: string; className: string }> = {
  CONFIRMED: {
    label: 'Confirmed',
    dot: 'bg-[#120324]',
    className: 'bg-[#d4ff00] text-[#120324] border-[#d4ff00] font-semibold shadow-[0_0_14px_rgba(212,255,0,0.28)]',
  },
  CLIENT_CONFIRMED: {
    label: 'Client Confirmed',
    dot: 'bg-[#120324]',
    className: 'bg-[#d4ff00] text-[#120324] border-[#f4f6f9]/60 font-bold shadow-[0_0_16px_rgba(212,255,0,0.38)]',
  },
  UNCLEAR: {
    label: 'Unclear',
    dot: 'bg-[#8e9bae]',
    className: 'bg-[#2e3b4e]/60 text-[#f4f6f9] border-[#8e9bae]/45',
  },
  MISSING: {
    label: 'Missing',
    dot: 'bg-[#8e9bae]/80',
    className: 'bg-[#1f083b] text-[#8e9bae] border-[#2e3b4e]',
  },
  UNVERIFIED: {
    label: 'Unverified',
    dot: 'bg-[#8e9bae]',
    className: 'bg-[#3d0b63]/65 text-[#f4f6f9] border-[#3d0b63]',
  },
  CLARIFIED_PENDING_REVIEW: {
    label: 'Clarified – needs review',
    dot: 'bg-[#d4ff00] shadow-[0_0_8px_rgba(212,255,0,0.85)]',
    className: 'bg-[#3d0b63]/75 text-[#d4ff00] border-[#d4ff00]/45',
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
