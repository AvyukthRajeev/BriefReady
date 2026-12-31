import { createHash } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { assertOwner, requireFreelancerUid } from './_lib/auth.js';
import {
  getSessionByToken,
  revokeSessionTokens,
  rotateSessionTokens,
} from './_lib/firebase.js';

const SessionActionSchema = z.object({
  token: z.string().min(1).optional(),
  action: z.enum(['revoke', 'rotate']),
});

function extractToken(req: VercelRequest): string {
  if (typeof req.headers?.authorization === 'string') {
    const bearer = req.headers.authorization.replace(/^Bearer\s+/i, '').trim();
    if (bearer) return bearer;
  }
  if (req.body && typeof req.body === 'object' && 'token' in req.body) {
    const bodyToken = (req.body as { token?: unknown }).token;
    if (typeof bodyToken === 'string' && bodyToken.trim()) {
      return bodyToken.trim();
    }
  }
  if (typeof req.query?.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'POST') {
    const uid = await requireFreelancerUid(req, res);
    if (!uid) return;

    const parsed = SessionActionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid session action body' });
    }

    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Missing token' });
    }

    try {
      const lookup = await getSessionByToken(token);
      if (!lookup) {
        return res.status(403).json({ error: 'Forbidden: invalid session token' });
      }
      if (!assertOwner(lookup.session, uid, res)) return;

      if (parsed.data.action === 'revoke') {
        const revokedCount = await revokeSessionTokens(lookup.session.id);
        return res.status(200).json({ ok: true, action: 'revoke', revokedCount });
      }

      const rotated = await rotateSessionTokens(lookup.session.id);
      return res.status(200).json({ ok: true, action: 'rotate', ...rotated });
    } catch (err) {
      console.error('POST /api/session error:', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Missing token' });
  }

  try {
    const result = await getSessionByToken(token);
    if (!result) {
      return res.status(403).json({ error: 'Forbidden: invalid session token' });
    }

    const { session, role } = result;
    const updatedAt =
      (session as unknown as { updatedAt?: string }).updatedAt ?? '';
    const etag = `"${createHash('sha1').update(`${session.id}:${updatedAt}`).digest('hex')}"`;

    res.setHeader?.('ETag', etag);

    // Lightweight metadata check for efficient polling
    if (req.query?.meta === '1' || req.query?.meta === 'true') {
      const ifNoneMatch = req.headers?.['if-none-match'];
      if (ifNoneMatch && ifNoneMatch === etag) {
        return res.status(304).end?.() ?? res.status(304).json({ updatedAt, etag });
      }
      return res.status(200).json({ updatedAt, etag });
    }

    // Freelancer gets full session data
    if (String(role) === 'freelancer' || String(role) === 'workspace') {
      return res.status(200).json({ role, session });
    }

    // Client roles get chat/messages + requirements + progress only (hide internal tasks)
    const { tasks: _hiddenTasks, ...clientSafeSession } =
      session as unknown as Record<string, unknown>;
    return res.status(200).json({ role, session: clientSafeSession });
  } catch (err) {
    console.error('GET /api/session error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
