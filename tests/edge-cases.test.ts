import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_INPUT_CHARS } from '../api/_lib/sanitize.ts';
import type { Session } from '../shared/types.ts';

const mockGetSessionByToken = vi.fn();
const mockSaveSession = vi.fn();
const mockAnalyseMessages = vi.fn();
const mockRequireFreelancerUid = vi.fn();
const mockAssertOwner = vi.fn();

vi.mock('../api/_lib/firebase.js', () => ({
  getSessionByToken: (...args: unknown[]) => mockGetSessionByToken(...args),
  saveSession: (...args: unknown[]) => mockSaveSession(...args),
}));

vi.mock('../api/_lib/gemini.js', () => ({
  analyseMessages: (...args: unknown[]) => mockAnalyseMessages(...args),
}));

vi.mock('../api/_lib/auth.js', () => ({
  requireFreelancerUid: (...args: unknown[]) => mockRequireFreelancerUid(...args),
  assertOwner: (...args: unknown[]) => mockAssertOwner(...args),
}));

import analyseHandler from '../api/analyse.ts';
import answerHandler from '../api/answer.ts';
import scopeHandler from '../api/scope.ts';
import submitHandler from '../api/submit.ts';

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
    getBody: () => body as Record<string, unknown>,
  };
}

function makeSession(extra: Record<string, unknown> = {}): Session {
  return {
    id: 'sess-edge',
    ownerUid: 'owner-1',
    stage: 'intake',
    messages: [{ id: 'm1', from: 'client', text: 'Build a 5-page site.' }],
    requirements: [
      {
        id: 'r1',
        category: 'pages',
        value: '5 pages',
        status: 'CONFIRMED',
        sourceMessageId: 'm1',
        exactQuote: '5-page site',
        clarificationQuestion: null,
        deferred: false,
      },
    ],
    tasks: [],
    ...extra,
  } as Session;
}

describe('Edge cases across /api/analyse, /api/answer, /api/submit, /api/scope', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSaveSession.mockResolvedValue(undefined);
    mockRequireFreelancerUid.mockResolvedValue('owner-1');
    mockAssertOwner.mockReturnValue(true);
    mockGetSessionByToken.mockResolvedValue({
      role: 'intake',
      session: makeSession(),
    });
  });

  it('rejects empty or whitespace-only messages on /api/analyse, /api/answer, and /api/scope', async () => {
    const r1 = createMockRes();
    await analyseHandler({ method: 'POST', body: { token: 't1', text: '   ' } } as VercelRequest, r1.res);
    expect(r1.getStatus()).toBe(400);

    const r2 = createMockRes();
    await answerHandler({ method: 'POST', body: { token: 't1', requirementId: 'r1', answer: '   ' } } as VercelRequest, r2.res);
    expect(r2.getStatus()).toBe(400);

    const r3 = createMockRes();
    await scopeHandler({ method: 'POST', body: { action: 'check', token: 't1', text: '   ' } } as VercelRequest, r3.res);
    expect(r3.getStatus()).toBe(400);
  });

  it('rejects messages over 8,000 characters with 413 on /api/scope as well as /api/analyse & /api/answer', async () => {
    const huge = 'x'.repeat(MAX_INPUT_CHARS + 1);
    const r = createMockRes();
    await scopeHandler({ method: 'POST', body: { action: 'check', token: 't1', text: huge } } as VercelRequest, r.res);
    expect(r.getStatus()).toBe(413);
  });

  it('prevents double submit on /api/submit with 409', async () => {
    mockGetSessionByToken.mockResolvedValueOnce({
      role: 'intake',
      session: makeSession({ status: 'submitted' }),
    });
    const r = createMockRes();
    await submitHandler({ method: 'POST', body: { token: 't1' } } as VercelRequest, r.res);
    expect(r.getStatus()).toBe(409);
  });

  it('answering after brief is frozen creates a proposedChange instead of mutating Brief v1', async () => {
    mockGetSessionByToken.mockResolvedValueOnce({
      role: 'intake',
      session: makeSession({
        frozenScope: { version: 1, frozenAt: '2026-12-31T10:00:00Z', baseline: '5 pages' },
      }),
    });
    const r = createMockRes();
    await answerHandler(
      {
        method: 'POST',
        body: { token: 't1', requirementId: 'r1', answer: 'Actually add 3 more pages' },
      } as VercelRequest,
      r.res,
    );

    expect(r.getStatus()).toBe(200);
    expect(r.getBody().proposedChange).toBe(true);
    const updated = r.getBody().session as Session & { proposedChanges?: unknown[] };
    expect(updated.requirements[0].value).toBe('5 pages'); // Brief v1 untouched!
    expect(updated.proposedChanges).toHaveLength(1);
    expect(mockAnalyseMessages).not.toHaveBeenCalled();
  });

  it('rejects missing or invalid tokens across routes', async () => {
    const rSub = createMockRes();
    await submitHandler({ method: 'POST', body: {} } as VercelRequest, rSub.res);
    expect(rSub.getStatus()).toBe(401);

    mockGetSessionByToken.mockResolvedValueOnce(null);
    const rAn = createMockRes();
    await analyseHandler({ method: 'POST', body: { token: 'missing', text: 'Hi' } } as VercelRequest, rAn.res);
    expect(rAn.getStatus()).toBe(404);
  });

  it('rejects wrong role calling owner-only /api/scope with 403', async () => {
    mockGetSessionByToken.mockResolvedValueOnce({
      role: 'intake',
      session: makeSession(),
    });
    const r = createMockRes();
    await scopeHandler(
      { method: 'POST', body: { action: 'freeze', token: 'intake-tok' } } as VercelRequest,
      r.res,
    );
    expect(r.getStatus()).toBe(403);
  });

  it('handles duplicate requests idempotently on /api/analyse without re-running Gemini', async () => {
    const r = createMockRes();
    await analyseHandler(
      { method: 'POST', body: { token: 't1', text: 'Build a 5-page site.' } } as VercelRequest,
      r.res,
    );
    expect(r.getStatus()).toBe(200);
    expect(r.getBody().duplicate).toBe(true);
    expect(mockAnalyseMessages).not.toHaveBeenCalled();
    expect(mockSaveSession).not.toHaveBeenCalled();
  });

  it('returns clear 502 error when Gemini returns invalid JSON after retry', async () => {
    mockAnalyseMessages.mockRejectedValueOnce(
      new Error('Requirements response failed validation after retry: Invalid JSON'),
    );
    const r = createMockRes();
    await analyseHandler(
      { method: 'POST', body: { token: 't1', text: 'Add newsletter signup' } } as VercelRequest,
      r.res,
    );
    expect(r.getStatus()).toBe(502);
    expect(String(r.getBody().error)).toMatch(/failed validation after retry/i);
  });
});

