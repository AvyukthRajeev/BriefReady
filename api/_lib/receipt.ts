import { createHash } from 'node:crypto';
import type { Requirement } from '../../shared/types.ts';

export interface FrozenScopeSnapshot {
  sessionId: string;
  confirmedItems: Array<{
    id: string;
    category: string;
    value: string;
    exactQuote: string | null;
  }>;
  unresolvedAtLock: Array<{
    id: string;
    category: string;
    value: string;
    status: string;
  }>;
}

export interface ApprovalReceipt {
  id: string;
  sessionId: string;
  approverName: string;
  approvedAt: string;
  scopeHash: string;
  snapshot: FrozenScopeSnapshot;
}

export function buildFrozenSnapshot(
  sessionId: string,
  requirements: Requirement[],
): { snapshot: FrozenScopeSnapshot; blockingItems: Requirement[] } {
  const confirmedItems = requirements
    .filter((r) => r.status === 'CONFIRMED' || r.status === 'CLIENT_CONFIRMED')
    .map((r) => ({
      id: r.id,
      category: r.category,
      value: r.value,
      exactQuote: r.exactQuote,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const blockingItems = requirements.filter(
    (r) =>
      !r.deferred &&
      r.status !== 'CONFIRMED' &&
      r.status !== 'CLIENT_CONFIRMED',
  );

  const unresolvedAtLock = requirements
    .filter(
      (r) =>
        r.deferred &&
        r.status !== 'CONFIRMED' &&
        r.status !== 'CLIENT_CONFIRMED',
    )
    .map((r) => ({
      id: r.id,
      category: r.category,
      value: r.value,
      status: r.status,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return {
    snapshot: {
      sessionId,
      confirmedItems,
      unresolvedAtLock,
    },
    blockingItems,
  };
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortDeep);
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = sortDeep(obj[key]);
    }
    return sorted;
  }
  return value;
}

export function canonicalizeScope(snapshot: FrozenScopeSnapshot): string {
  return JSON.stringify(sortDeep(snapshot));
}

export function computeScopeHash(snapshot: FrozenScopeSnapshot): string {
  return createHash('sha256').update(canonicalizeScope(snapshot), 'utf8').digest('hex');
}
