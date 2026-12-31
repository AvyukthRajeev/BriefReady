import { describe, expect, it } from 'vitest';
import { verifyRequirements } from '../api/_lib/verify.js';
import precomputedSamples from '../src/mocks/precomputedSamples.json';
import type { Message, Requirement } from '../shared/types.js';

describe('precomputedSamples integrity', () => {
  it('passes verifyRequirements with zero unsupported confirmations', () => {
    for (const key of ['ecommerce', 'saas'] as const) {
      const sample = precomputedSamples[key];
      const msg: Message = {
        id: sample.requirements[0]?.sourceMessageId ?? `sample-${key}`,
        from: 'client',
        text: sample.originalRequest,
      };
      const verified = verifyRequirements(sample.requirements as Requirement[], [msg]);
      for (const req of verified) {
        if (req.status === 'CONFIRMED') {
          expect(req.exactQuote).toBeTruthy();
          expect(
            sample.originalRequest.toLowerCase().includes(req.exactQuote!.toLowerCase()),
          ).toBe(true);
        }
      }
    }
  });
});
