import { describe, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';

vi.mock('../api/_lib/firebase.js', () => ({
  getSessionByToken: vi.fn(async (token: string) => {
    if (token === 'progress-tok') {
      return {
        role: 'progress',
        session: { id: 's1', ownerUid: 'owner-1', stage: 'intake', messages: [], requirements: [], tasks: [] },
      };
    }
    if (token === 'intake-tok') {
      return {
        role: 'intake',
        session: { id: 's1', ownerUid: 'owner-1', stage: 'intake', messages: [], requirements: [], tasks: [] },
      };
    }
    return null;
  }),
  saveSession: vi.fn(),
  getDb: vi.fn(),
}));

vi.mock('../api/_lib/auth.js', () => ({
  requireFreelancerUid: vi.fn(async (_req: VercelRequest, res: VercelResponse) => {
    res.status(401).json({ error: 'Unauthorized' });
    return null;
  }),
  assertOwner: vi.fn(() => false),
}));

import sessionsHandler from '../api/sessions.js';
import requirementHandler from '../api/requirement.js';
import taskHandler from '../api/task.js';
import answerHandler from '../api/answer.js';
import chatHandler from '../api/chat.js';
import submitHandler from '../api/submit.js';

function mockRes() {
  const state: { status: number; body: unknown } = { status: 200, body: null };
  const res = {
    status(code: number) {
      state.status = code;
      return this;
    },
    json(data: unknown) {
      state.body = data;
      return this;
    },
  } as unknown as VercelResponse;
  return { res, state };
}

describe('Access & role isolation', () => {
  it('refuses unauthenticated GET /api/sessions with 401', async () => {
    const req = { method: 'GET', headers: {} } as unknown as VercelRequest;
    const { res, state } = mockRes();
    await sessionsHandler(req, res);
    expect(state.status).toBe(401);
  });

  it('refuses freelancer-only /api/requirement and /api/task without valid freelancer auth', async () => {
    const { res: res1, state: st1 } = mockRes();
    await requirementHandler(
      { method: 'POST', headers: {}, body: { token: 'intake-tok', id: 'r1', status: 'CONFIRMED' } } as unknown as VercelRequest,
      res1,
    );
    expect(st1.status).toBe(401);

    const { res: res2, state: st2 } = mockRes();
    await taskHandler(
      { method: 'POST', headers: {}, body: { token: 'intake-tok', action: 'generate' } } as unknown as VercelRequest,
      res2,
    );
    expect(st2.status).toBe(401);
  });

  it('refuses read-only progress token on /api/answer, /api/chat, and /api/submit with 403', async () => {
    const { res: r1, state: s1 } = mockRes();
    await answerHandler(
      { method: 'POST', body: { token: 'progress-tok', requirementId: 'r1', answer: '5 pages' } } as unknown as VercelRequest,
      r1,
    );
    expect(s1.status).toBe(403);

    const { res: r2, state: s2 } = mockRes();
    await chatHandler(
      { method: 'POST', body: { token: 'progress-tok', text: 'hello' } } as unknown as VercelRequest,
      r2,
    );
    expect(s2.status).toBe(403);

    const { res: r3, state: s3 } = mockRes();
    await submitHandler(
      { method: 'POST', body: { token: 'progress-tok' } } as unknown as VercelRequest,
      r3,
    );
    expect(s3.status).toBe(403);
  });
});
