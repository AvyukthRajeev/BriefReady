import type { GoogleGenAI } from '@google/genai';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FALLBACK_MODEL,
  GEMINI_MODEL,
  generateWithResilience,
} from '../api/_lib/models.ts';
import type { Session } from '../shared/types.ts';

const mockGetSessionByToken = vi.fn();

vi.mock('../api/_lib/firebase.js', () => ({
  getSessionByToken: (...args: unknown[]) => mockGetSessionByToken(...args),
}));

import faqHandler, {
  FAQ_MAX_QUESTION_CHARS,
  FAQ_RATE_LIMIT_MAX,
  resetFaqRateLimitsForTest,
} from '../api/faq.ts';

function createMockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as VercelResponse;
  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body as { answer?: string; source?: string; error?: string },
  };
}

function makeSession(): Session {
  return {
    id: 'sess-faq',
    ownerUid: 'u1',
    stage: 'intake',
    messages: [],
    requirements: [],
    tasks: [],
  };
}

describe('POST /api/faq — auth, quota & 500-char cap', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetFaqRateLimitsForTest();
    mockGetSessionByToken.mockResolvedValue({
      role: 'intake',
      session: makeSession(),
    });
  });

  it('rejects missing token with 401', async () => {
    const { res, getStatus } = createMockRes();
    await faqHandler(
      { method: 'POST', body: { question: 'How do I navigate?' } } as VercelRequest,
      res,
    );
    expect(getStatus()).toBe(401);
  });

  it('rejects invalid or progress-only tokens with 403', async () => {
    mockGetSessionByToken.mockResolvedValueOnce(null);
    const r1 = createMockRes();
    await faqHandler(
      { method: 'POST', body: { token: 'bad', question: 'How do I navigate?' } } as VercelRequest,
      r1.res,
    );
    expect(r1.getStatus()).toBe(403);

    mockGetSessionByToken.mockResolvedValueOnce({
      role: 'progress',
      session: makeSession(),
    });
    const r2 = createMockRes();
    await faqHandler(
      { method: 'POST', body: { token: 'prog-1', question: 'How do I navigate?' } } as VercelRequest,
      r2.res,
    );
    expect(r2.getStatus()).toBe(403);
  });

  it('rejects questions longer than 500 characters with 400', async () => {
    const { res, getStatus } = createMockRes();
    await faqHandler(
      {
        method: 'POST',
        body: {
          token: 'intake-1',
          question: 'x'.repeat(FAQ_MAX_QUESTION_CHARS + 1),
        },
      } as VercelRequest,
      res,
    );
    expect(getStatus()).toBe(400);
  });

  it('enforces per-token rate limit (429 after 10 requests/min)', async () => {
    for (let i = 0; i < FAQ_RATE_LIMIT_MAX; i++) {
      const r = createMockRes();
      await faqHandler(
        {
          method: 'POST',
          headers: { 'x-forwarded-for': `10.0.0.${i}` },
          body: { token: 'same-token', question: 'How do I navigate?' },
        } as unknown as VercelRequest,
        r.res,
      );
      expect(r.getStatus()).toBe(200);
    }

    const blocked = createMockRes();
    await faqHandler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '10.0.0.99' },
        body: { token: 'same-token', question: 'How do I navigate?' },
      } as unknown as VercelRequest,
      blocked.res,
    );
    expect(blocked.getStatus()).toBe(429);
  });

  it('enforces per-IP rate limit (429 after 10 requests/min even across tokens)', async () => {
    for (let i = 0; i < FAQ_RATE_LIMIT_MAX; i++) {
      const r = createMockRes();
      await faqHandler(
        {
          method: 'POST',
          headers: { 'x-forwarded-for': '203.0.113.5' },
          body: { token: `tok-${i}`, question: 'How do I navigate?' },
        } as unknown as VercelRequest,
        r.res,
      );
      expect(r.getStatus()).toBe(200);
    }

    const blocked = createMockRes();
    await faqHandler(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.5' },
        body: { token: 'tok-fresh', question: 'How do I navigate?' },
      } as unknown as VercelRequest,
      blocked.res,
    );
    expect(blocked.getStatus()).toBe(429);
  });
});

describe('generateWithResilience — retry once + fallback model', () => {
  it('retries once on 429/503/404 and succeeds on FALLBACK_MODEL', async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'))
      .mockRejectedValueOnce(new Error('404 NOT_FOUND'))
      .mockResolvedValueOnce({ text: 'Fallback succeeded' });

    const mockAi = { models: { generateContent } } as unknown as GoogleGenAI;
    const result = await generateWithResilience(mockAi, { contents: 'hi' });

    expect(result).toEqual({
      text: 'Fallback succeeded',
      modelUsed: FALLBACK_MODEL,
    });
    expect(generateContent).toHaveBeenCalledTimes(3);
    expect(generateContent.mock.calls[0][0].model).toBe(GEMINI_MODEL);
    expect(generateContent.mock.calls[1][0].model).toBe(GEMINI_MODEL);
    expect(generateContent.mock.calls[2][0].model).toBe(FALLBACK_MODEL);
  });

  it('throws clearly labelled AI_MODEL_UNAVAILABLE when both primary and fallback fail', async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValue(new Error('503 UNAVAILABLE'));

    const mockAi = { models: { generateContent } } as unknown as GoogleGenAI;
    await expect(
      generateWithResilience(mockAi, { contents: 'hi' }),
    ).rejects.toThrow(/AI_MODEL_UNAVAILABLE/);
  });
});
