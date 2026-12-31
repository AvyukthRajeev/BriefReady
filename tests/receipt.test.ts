import { describe, expect, it } from 'vitest';
import {
  buildFrozenSnapshot,
  canonicalizeScope,
  computeScopeHash,
} from '../api/_lib/receipt.js';
import type { Requirement } from '../shared/types.js';

describe('Brief v1 Receipt SHA-256 determinism & tampering', () => {
  const sampleReqs: Requirement[] = [
    {
      id: 'r2',
      category: 'feature',
      value: 'Booking form',
      status: 'CONFIRMED',
      sourceMessageId: 'm1',
      exactQuote: 'booking form',
      clarificationQuestion: null,
      deferred: false,
    },
    {
      id: 'r1',
      category: 'pages',
      value: '5 pages',
      status: 'CLIENT_CONFIRMED',
      sourceMessageId: 'm1',
      exactQuote: '5 pages',
      clarificationQuestion: null,
      deferred: false,
    },
    {
      id: 'r3',
      category: 'deadline',
      value: 'Target launch date deferred',
      status: 'UNCLEAR',
      sourceMessageId: 'm1',
      exactQuote: 'soon',
      clarificationQuestion: 'Exact date?',
      deferred: true,
    },
  ];

  it('produces identical SHA-256 hash regardless of requirement ordering', () => {
    const a = buildFrozenSnapshot('sess-1', sampleReqs);
    const b = buildFrozenSnapshot('sess-1', [...sampleReqs].reverse());

    expect(a.blockingItems).toHaveLength(0);
    expect(a.snapshot.unresolvedAtLock).toHaveLength(1);
    expect(canonicalizeScope(a.snapshot)).toBe(canonicalizeScope(b.snapshot));
    expect(computeScopeHash(a.snapshot)).toBe(computeScopeHash(b.snapshot));
  });

  it('detects tampering when a single character in confirmed scope changes', () => {
    const { snapshot } = buildFrozenSnapshot('sess-1', sampleReqs);
    const originalHash = computeScopeHash(snapshot);

    const tampered = {
      ...snapshot,
      confirmedItems: snapshot.confirmedItems.map((item, idx) =>
        idx === 0 ? { ...item, value: `${item.value}!` } : item,
      ),
    };
    expect(computeScopeHash(tampered)).not.toBe(originalHash);
  });

  it('blocks approval when non-deferred unresolved items exist', () => {
    const withBlocking: Requirement[] = [
      ...sampleReqs,
      {
        id: 'r4',
        category: 'design',
        value: 'Color palette',
        status: 'MISSING',
        sourceMessageId: null,
        exactQuote: null,
        clarificationQuestion: 'Which colors?',
        deferred: false,
      },
    ];
    const { blockingItems } = buildFrozenSnapshot('sess-1', withBlocking);
    expect(blockingItems.map((b) => b.id)).toEqual(['r4']);
  });
});
