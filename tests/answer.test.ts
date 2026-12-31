import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

import answerHandler from '../api/answer.ts';
import taskHandler from '../api/task.ts';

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
    getBody: () => body as { session?: Session; error?: string },
  };
}

function makeSession(): Session {
  return {
    id: 'sess-1',
    ownerUid: 'freelancer-1',
    stage: 'intake',
    messages: [
      { id: 'm1', from: 'client', text: 'Build a 5-page website. Launch soon.' },
    ],
    requirements: [
      {
        id: 'r-deadline',
        category: 'deadline',
        value: 'Launch soon',
        status: 'UNCLEAR',
        sourceMessageId: 'm1',
        exactQuote: 'Launch soon',
        clarificationQuestion: 'What is the exact launch date?',
        deferred: false,
      },
      {
        id: 'r-pages',
        category: 'pages',
        value: '5 pages',
        status: 'CONFIRMED',
        sourceMessageId: 'm1',
        exactQuote: '5-page website',
        clarificationQuestion: null,
        deferred: false,
      },
    ],
    tasks: [],
  };
}

describe('POST /api/answer — Proof or Ask integrity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSaveSession.mockResolvedValue(undefined);
    mockGetSessionByToken.mockResolvedValue({
      role: 'intake',
      session: makeSession(),
    });
  });

  it('saves CLARIFIED_PENDING_REVIEW with sourceMessageId and aiFallback: true when Gemini fails', async () => {
    mockAnalyseMessages.mockRejectedValue(new Error('Gemini timeout'));

    const req = {
      method: 'POST',
      body: {
        token: 'tok-1',
        requirementId: 'r-deadline',
        answer: 'January 25, 2027',
      },
    } as VercelRequest;
    const { res, getStatus, getBody } = createMockRes();

    await answerHandler(req, res);

    expect(getStatus()).toBe(200);
    const updated = getBody().session!;
    const reqItem = updated.requirements.find((r) => r.id === 'r-deadline')!;
    const replyMsg = updated.messages[updated.messages.length - 1];

    expect(reqItem.status).toBe('CLARIFIED_PENDING_REVIEW');
    expect(reqItem.status).not.toBe('CONFIRMED');
    expect(reqItem.aiFallback).toBe(true);
    expect(reqItem.sourceMessageId).toBe(replyMsg.id);
    expect(reqItem.exactQuote).toBe('January 25, 2027');
    expect(replyMsg.from).toBe('client');
    expect(mockSaveSession).toHaveBeenCalledTimes(1);
  });

  it.each(['maybe next month', 'not sure yet', 'I think Friday', 'depends on boss', 'ASAP', 'soon'])(
    'treats vague reply "%s" as UNCLEAR even when Gemini returns CONFIRMED',
    async (vagueAnswer) => {
      mockAnalyseMessages.mockImplementation(async (messages) => {
        const latest = messages[messages.length - 1];
        return [
          {
            id: 'r-deadline',
            category: 'deadline',
            value: vagueAnswer,
            status: 'CONFIRMED',
            sourceMessageId: latest.id,
            exactQuote: vagueAnswer,
            clarificationQuestion: null,
            deferred: false,
          },
        ];
      });

      const req = {
        method: 'POST',
        body: {
          token: 'tok-1',
          requirementId: 'r-deadline',
          answer: vagueAnswer,
        },
      } as VercelRequest;
      const { res, getStatus, getBody } = createMockRes();

      await answerHandler(req, res);

      expect(getStatus()).toBe(200);
      const updated = getBody().session!;
      const reqItem = updated.requirements.find((r) => r.id === 'r-deadline')!;
      expect(reqItem.status).toBe('UNCLEAR');
      expect(reqItem.status).not.toBe('CONFIRMED');
    },
  );

  it('saves a clear reply as CONFIRMED when both AI and exact-quote verifier support it', async () => {
    const clearAnswer = 'January 25, 2027';
    mockAnalyseMessages.mockImplementation(async (messages) => {
      const latest = messages[messages.length - 1];
      return [
        {
          id: 'r-deadline',
          category: 'deadline',
          value: 'Launch on January 25, 2027',
          status: 'CONFIRMED',
          sourceMessageId: latest.id,
          exactQuote: clearAnswer,
          clarificationQuestion: null,
          deferred: false,
        },
      ];
    });

    const req = {
      method: 'POST',
      body: {
        token: 'tok-1',
        requirementId: 'r-deadline',
        answer: clearAnswer,
      },
    } as VercelRequest;
    const { res, getStatus, getBody } = createMockRes();

    await answerHandler(req, res);

    expect(getStatus()).toBe(200);
    const updated = getBody().session!;
    const reqItem = updated.requirements.find((r) => r.id === 'r-deadline')!;
    const replyMsg = updated.messages[updated.messages.length - 1];
    expect(reqItem.status).toBe('CONFIRMED');
    expect(reqItem.sourceMessageId).toBe(replyMsg.id);
    expect(reqItem.exactQuote).toBe(clearAnswer);
  });

  it('marks a deferred reply with deferred: true and never CONFIRMED', async () => {
    const req = {
      method: 'POST',
      body: {
        token: 'tok-1',
        requirementId: 'r-deadline',
        deferred: true,
      },
    } as VercelRequest;
    const { res, getStatus, getBody } = createMockRes();

    await answerHandler(req, res);

    expect(getStatus()).toBe(200);
    const updated = getBody().session!;
    const reqItem = updated.requirements.find((r) => r.id === 'r-deadline')!;
    expect(reqItem.deferred).toBe(true);
    expect(reqItem.status).not.toBe('CONFIRMED');
    expect(updated.messages).toHaveLength(1);
    expect(mockAnalyseMessages).not.toHaveBeenCalled();
  });

  it('task generator excludes CLARIFIED_PENDING_REVIEW, UNCLEAR, deferred, and aiFallback items', async () => {
    mockRequireFreelancerUid.mockResolvedValue('freelancer-1');
    mockAssertOwner.mockReturnValue(true);
    mockGetSessionByToken.mockResolvedValue({
      role: 'workspace',
      session: {
        ...makeSession(),
        requirements: [
          {
            id: 'r-ok',
            category: 'pages',
            value: 'Build 5 pages',
            status: 'CONFIRMED',
            sourceMessageId: 'm1',
            exactQuote: '5-page website',
            clarificationQuestion: null,
            deferred: false,
          },
          {
            id: 'r-pending',
            category: 'deadline',
            value: 'January 25, 2027',
            status: 'CLARIFIED_PENDING_REVIEW',
            sourceMessageId: 'm2',
            exactQuote: 'January 25, 2027',
            clarificationQuestion: null,
            deferred: false,
            aiFallback: true,
          },
          {
            id: 'r-def',
            category: 'content',
            value: 'Final copy',
            status: 'CONFIRMED',
            sourceMessageId: 'm1',
            exactQuote: 'copy',
            clarificationQuestion: null,
            deferred: true,
          },
        ],
      },
    });

    const req = {
      method: 'POST',
      body: { token: 'ws-1', action: 'generate' },
    } as VercelRequest;
    const { res, getStatus, getBody } = createMockRes();

    await taskHandler(req, res);

    expect(getStatus()).toBe(200);
    const tasks = getBody().session!.tasks;
    expect(tasks).toHaveLength(1);
    expect(tasks[0].requirementId).toBe('r-ok');
  });
});
