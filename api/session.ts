import { createHash } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { Session } from '../shared/types.ts';
import { assertOwner, requireFreelancerUid } from './_lib/auth.js';
import {
  getDb,
  getSessionByToken,
  revokeSessionTokens,
  rotateSessionTokens,
  saveSession,
} from './_lib/firebase.js';

const SessionActionSchema = z.object({
  token: z.string().min(1).optional(),
  action: z.enum(['revoke', 'rotate']),
});

const PatchSessionSchema = z.object({
  id: z.string().trim().min(1).optional(),
  token: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  clientName: z.string().trim().max(160).optional(),
  projectType: z.string().trim().max(120).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  deadline: z.string().trim().max(64).nullable().optional(),
  progress: z.number().min(0).max(100).optional(),
  nextAction: z.string().trim().max(400).optional(),
  frozen: z.boolean().optional(),
  stage: z.enum(['intake', 'review', 'executing']).optional(),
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

  if (req.method === 'PATCH' || req.method === 'DELETE') {
    const uid = await requireFreelancerUid(req, res);
    if (!uid) return;

    const bodyObj = (req.body ?? {}) as Record<string, unknown>;
    const sessionId =
      typeof req.query?.id === 'string' && req.query.id.trim()
        ? req.query.id.trim()
        : typeof bodyObj.id === 'string'
          ? bodyObj.id.trim()
          : '';
    const token = extractToken(req);

    try {
      let targetSession: Session | null = null;
      if (sessionId) {
        const snap = await getDb().collection('sessions').doc(sessionId).get();
        if (snap.exists) {
          targetSession = snap.data() as Session;
        }
      } else if (token) {
        const lookup = await getSessionByToken(token);
        if (lookup) {
          targetSession = lookup.session;
        }
      }

      if (!targetSession) {
        return res.status(404).json({ error: 'Session not found' });
      }
      if (!assertOwner(targetSession, uid, res)) return;

      if (req.method === 'DELETE') {
        await revokeSessionTokens(targetSession.id);
        await getDb().collection('sessions').doc(targetSession.id).delete();
        return res.status(200).json({ ok: true, deletedId: targetSession.id });
      }

      const parsedPatch = PatchSessionSchema.safeParse(req.body ?? {});
      if (!parsedPatch.success) {
        return res
          .status(400)
          .json({ error: 'Invalid patch body', details: parsedPatch.error.flatten() });
      }

      const { id: _id, token: _tok, ...patchFields } = parsedPatch.data;
      const updated = {
        ...targetSession,
        ...patchFields,
      } as Session;
      await saveSession(updated);
      return res.status(200).json({ ok: true, session: updated });
    } catch (err) {
      console.error(`${req.method} /api/session error:`, err);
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
