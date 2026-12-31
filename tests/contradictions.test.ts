import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Requirement, Session } from '../shared/types.ts';
import { mergeContradictions } from '../api/_lib/verify.ts';

const mockGetSessionByToken = vi.fn();
const mockSaveSession = vi.fn();
const mockAnalyseMessages = vi.fn();

vi.mock('../api/_lib/firebase.js', () => ({
  getSessionByToken: (...args: unknown[]) => mockGetSessionByToken(...args),
  saveSession: (...args: unknown[]) => mockSaveSession(...args),
}));

vi.mock('../api/_lib/gemini.js', () => ({
  analyseMessages: (...args: unknown[]) => mockAnalyseMessages(...args),
}));

import analyseHandler from '../api/analyse.ts';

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

describe('Contradiction handling — never silently overwrite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSaveSession.mockResolvedValue(undefined);
  });

  it('keeps both quotes and message IDs when message 2 contradicts message 1 ("5 pages" vs "make it 8 pages")', () => {
    const previous: Requirement[] = [
      {
        id: 'req-pages',
        category: 'pages',
        value: '5 pages',
        status: 'CONFIRMED',
        sourceMessageId: 'm1',
        exactQuote: '5 pages',
        clarificationQuestion: null,
        deferred: false,
      },
    ];
    const incoming: Requirement[] = [
      {
        id: 'req-pages',
        category: 'pages',
        value: '8 pages',
        status: 'CONFIRMED',
        sourceMessageId: 'm2',
        exactQuote: 'make it 8 pages',
        clarificationQuestion: null,
        deferred: false,
      },
    ];

    const [merged] = mergeContradictions(previous, incoming);
    expect(merged.status).toBe('UNCLEAR');
    expect(merged.status).not.toBe('CONFIRMED');
    expect(merged.contradictions).toHaveLength(2);
    expect(merged.contradictions).toEqual([
      { messageId: 'm1', exactQuote: '5 pages', value: '5 pages' },
      { messageId: 'm2', exactQuote: 'make it 8 pages', value: '8 pages' },
    ]);
    expect(merged.clarificationQuestion).toContain('5 pages');
    expect(merged.clarificationQuestion).toContain('make it 8 pages');
  });

  it('POST /api/analyse preserves both quotes even if Gemini tries to overwrite as CONFIRMED', async () => {
    const existingSession: Session = {
      id: 's-contradict',
      ownerUid: 'u1',
      stage: 'intake',
      messages: [{ id: 'm1', from: 'client', text: 'I want 5 pages for my portfolio.' }],
      requirements: [
        {
          id: 'req-pages',
          category: 'pages',
          value: '5 pages',
          status: 'CONFIRMED',
          sourceMessageId: 'm1',
          exactQuote: '5 pages',
          clarificationQuestion: null,
          deferred: false,
        },
      ],
      tasks: [],
    };

    mockGetSessionByToken.mockResolvedValue({
      role: 'intake',
      session: existingSession,
    });

    mockAnalyseMessages.mockImplementation(async (messages) => {
      const latest = messages[messages.length - 1];
      return [
        {
          id: 'req-pages',
          category: 'pages',
          value: '8 pages',
          status: 'CONFIRMED', // Gemini attempts to silently overwrite!
          sourceMessageId: latest.id,
          exactQuote: 'make it 8 pages',
          clarificationQuestion: null,
          deferred: false,
        },
      ];
    });

    const req = {
      method: 'POST',
      body: { token: 'tok-1', text: 'Actually, make it 8 pages instead.' },
    } as VercelRequest;
    const { res, getStatus, getBody } = createMockRes();

    await analyseHandler(req, res);

    expect(getStatus()).toBe(200);
    const updated = getBody().session!;
    const pagesReq = updated.requirements.find((r) => r.id === 'req-pages')!;
    const m2 = updated.messages[updated.messages.length - 1];

    expect(pagesReq.status).toBe('UNCLEAR');
    expect(pagesReq.contradictions).toHaveLength(2);
    expect(pagesReq.contradictions![0]).toMatchObject({
      messageId: 'm1',
      exactQuote: '5 pages',
    });
    expect(pagesReq.contradictions![1]).toMatchObject({
      messageId: m2.id,
      exactQuote: 'make it 8 pages',
    });
    expect(pagesReq.clarificationQuestion).toContain('5 pages');
    expect(pagesReq.clarificationQuestion).toContain('make it 8 pages');
    expect(mockSaveSession).toHaveBeenCalledTimes(1);
  });

  it('does not create a false contradiction when the requirement value is unchanged', () => {
    const previous: Requirement[] = [
      {
        id: 'req-pages',
        category: 'pages',
        value: '5 pages',
        status: 'CONFIRMED',
        sourceMessageId: 'm1',
        exactQuote: '5 pages',
        clarificationQuestion: null,
        deferred: false,
      },
    ];
    const incoming: Requirement[] = [{ ...previous[0] }];

    const [merged] = mergeContradictions(previous, incoming);
    expect(merged.status).toBe('CONFIRMED');
    expect(merged.contradictions).toBeUndefined();
  });
});
