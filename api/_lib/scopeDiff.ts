import type { Session } from '../../shared/types.ts';

export interface ScopeDiffResult {
  baselineSummary: {
    stage: Session['stage'];
    requirementCount: number;
    confirmedCount: number;
    taskCount: number;
  };
  incomingTextLength: number;
  normalizedBaselineLength: number;
  changed: boolean;
  addedLines: string[];
  removedLines: string[];
}

export function diffScope(baseline: string | Session, text: string): ScopeDiffResult {
  const baselineText =
    typeof baseline === 'string'
      ? baseline
      : baseline.requirements
          .map((r) => `[${r.category}] ${r.status}: ${r.value}`)
          .join('\n');

  const baselineLines = baselineText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const nextLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const baselineSet = new Set(baselineLines);
  const nextSet = new Set(nextLines);

  const addedLines = nextLines.filter((l) => !baselineSet.has(l));
  const removedLines = baselineLines.filter((l) => !nextSet.has(l));

  const baselineObj = typeof baseline === 'string' ? null : baseline;

  return {
    baselineSummary: {
      stage: baselineObj?.stage ?? 'intake',
      requirementCount: baselineObj?.requirements.length ?? baselineLines.length,
      confirmedCount:
        baselineObj?.requirements.filter((r) => r.status === 'CONFIRMED').length ?? 0,
      taskCount: baselineObj?.tasks.length ?? 0,
    },
    incomingTextLength: text.length,
    normalizedBaselineLength: baselineText.length,
    changed: addedLines.length > 0 || removedLines.length > 0,
    addedLines,
    removedLines,
  };
}
