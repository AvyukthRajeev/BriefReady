import type { Session } from '../../shared/types.ts';
import { exceedsMaxInput, MAX_INPUT_CHARS, neutralizeDelimiters } from './sanitize.js';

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
  if (exceedsMaxInput(text)) {
    throw new Error(`Scope text exceeds maximum length of ${MAX_INPUT_CHARS} characters`);
  }
  const safeText = neutralizeDelimiters(text);
  const baselineText =
    typeof baseline === 'string'
      ? neutralizeDelimiters(baseline)
      : baseline.requirements
          .map((r) => `[${r.category}] ${r.status}: ${neutralizeDelimiters(r.value)}`)
          .join('\n');

  const baselineLines = baselineText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const nextLines = safeText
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
