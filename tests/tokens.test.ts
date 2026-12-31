import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateToken, hashToken } from '../api/_lib/firebase.ts';
import type { Session } from '../shared/types.ts';

const mockGetSessionByToken = vi.fn();
const mockRevokeSessionTokens = vi.fn();
const mockRotateSessionTokens = vi.fn();
const mockRequireFreelancerUid = vi.fn();
const mockAssertOwner = vi.fn();

vi.mock('../api/_lib/firebase.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/_lib/firebase.ts')>();
  return {
    ...actual,
    getSessionByToken: (...args: unknown[]) => mockGetSessionByToken(...args),
    revokeSessionTokens: (...args: unknown[]) => mockRevokeSessionTokens(...args),
    rotateSessionTokens: (...args: unknown[]) => mockRotateSessionTokens(...args),
  };
});

vi.mock('../api/_lib/auth.js', () => ({
  requireFreelancerUid: (...args: unknown[]) => mockRequireFreelancerUid(...args),
  assertOwner: (...args: unknown[]) => mockAssertOwner(...args),
}));

import sessionHandler from '../api/session.ts';

function createMockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const headers: Record<string, string> = {};
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = v;
    },
    end() {
      return res;
    },
  } as unknown as VercelResponse;
  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
    getHeaders: () => headers,
  };
}

describe('Token security & lightweight polling', () => {
  const sampleSession = {
    id: 'sess-tok',
    ownerUid: 'owner-1',
    stage: 'intake',
    updatedAt: '2026-12-31T19:00:00.000Z',
    messages: [],
    requirements: [],
    tasks: [{ id: 't1', requirementId: 'r1', title: 'Internal task', state: 'todo' }],
  } as unknown as Session;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireFreelancerUid.mockResolvedValue('owner-1');
    mockAssertOwner.mockReturnValue(true);
    mockGetSessionByToken.mockResolvedValue({
      role: 'workspace',
      session: sampleSession,
    });
    mockRevokeSessionTokens.mockResolvedValue(3);
    mockRotateSessionTokens.mockResolvedValue({
      intakeToken: 'new-intake',
      progressToken: 'new-progress',
      workspaceToken: 'new-workspace',
    });
  });

  it('generates >= 128-bit random tokens and deterministic 64-char SHA-256 hashes', () => {
    const t1 = generateToken();
    const t2 = generateToken();
    expect(t1).not.toBe(t2);
    // 24 random bytes = 192 bits >= 128 bits (32 base64url chars)
    expect(t1.length).toBeGreaterThanOrEqual(32);

    const h1 = hashToken(t1);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toBe(t1);
  });

  it('GET /api/session?meta=1 accepts Authorization Bearer header and returns updatedAt + ETag', async () => {
    const r1 = createMockRes();
    await sessionHandler(
      {
        method: 'GET',
        headers: { authorization: 'Bearer ws-secret-token' },
        query: { meta: '1' },
      } as unknown as VercelRequest,
      r1.res,
    );

    expect(r1.getStatus()).toBe(200);
    expect(mockGetSessionByToken).toHaveBeenCalledWith('ws-secret-token');
    expect(r1.getBody()).toMatchObject({
      updatedAt: '2026-12-31T19:00:00.000Z',
    });
    const etag = r1.getHeaders()['etag'];
    expect(etag).toBeTruthy();

    // Conditional request with matching If-None-Match returns 304
    const r2 = createMockRes();
    await sessionHandler(
      {
        method: 'GET',
        headers: {
          authorization: 'Bearer ws-secret-token',
          'if-none-match': etag,
        },
        query: { meta: '1' },
      } as unknown as VercelRequest,
      r2.res,
    );
    expect(r2.getStatus()).toBe(304);
  });

  it('POST /api/session supports owner revoke and rotate actions', async () => {
    const rRevoke = createMockRes();
    await sessionHandler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer ws-secret-token' },
        body: { action: 'revoke' },
      } as unknown as VercelRequest,
      rRevoke.res,
    );
    expect(rRevoke.getStatus()).toBe(200);
    expect(mockRevokeSessionTokens).toHaveBeenCalledWith('sess-tok');

    const rRotate = createMockRes();
    await sessionHandler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer ws-secret-token' },
        body: { action: 'rotate' },
      } as unknown as VercelRequest,
      rRotate.res,
    );
    expect(rRotate.getStatus()).toBe(200);
    expect(mockRotateSessionTokens).toHaveBeenCalledWith('sess-tok');
    expect(rRotate.getBody()).toMatchObject({
      ok: true,
      action: 'rotate',
      workspaceToken: 'new-workspace',
    });
  });
});
