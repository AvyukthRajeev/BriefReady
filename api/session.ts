import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getDb, getSessionByToken, saveSession } from './_lib/firebase.js';
import { assertOwner, requireFreelancerUid } from './_lib/auth.js';

const PatchSessionSchema = z.object({
  id: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  clientName: z.string().trim().max(160).optional(),
  projectType: z.string().trim().max(120).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  deadline: z.string().trim().max(64).nullable().optional(),
  progress: z.number().min(0).max(100).optional(),
  nextAction: z.string().trim().max(400).optional(),
  frozen: z.boolean().optional(),
  stage: z.string().trim().min(1).max(64).optional(),
});

function extractToken(req: VercelRequest): string {
  if (typeof req.query.token === 'string' && req.query.token.trim()) return req.query.token.trim();
  if (typeof req.headers.authorization === 'string') {
    return req.headers.authorization.replace(/^Bearer\s+/i, '').trim();
  }
  return '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'PATCH' && req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (req.method === 'GET') {
    const token = extractToken(req);
    if (!token) return res.status(401).json({ error: 'Missing token' });

    try {
      const result = await getSessionByToken(token);
      if (!result) return res.status(403).json({ error: 'Forbidden: invalid session token' });

      const { session, role } = result;
      const normalizedRole = String(role);
      if (normalizedRole === 'workspace' || normalizedRole === 'freelancer') {
        const uid = await requireFreelancerUid(req, res);
        if (!uid) return;
        if (!assertOwner(session, uid, res)) return;
        return res.status(200).json({ role, session });
      }

      const { tasks: _hiddenTasks, ...clientSafeSession } = session as unknown as Record<string, unknown>;
      return res.status(200).json({ role, session: clientSafeSession });
    } catch (err) {
      console.error('GET /api/session error:', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }

  const uid = await requireFreelancerUid(req, res);
  if (!uid) return;

  const bodyObj = (req.body ?? {}) as Record<string, unknown>;
  const sessionId =
    typeof req.query.id === 'string' && req.query.id.trim()
      ? req.query.id.trim()
      : typeof bodyObj.id === 'string'
        ? bodyObj.id.trim()
        : '';
  const token = extractToken(req);

  try {
    let sessionRecord: Record<string, unknown> | null = null;
    let docId = sessionId;

    if (sessionId) {
      const snap = await getDb().collection('sessions').doc(sessionId).get();
      if (snap.exists) {
        sessionRecord = snap.data() as Record<string, unknown>;
        docId = snap.id;
      }
    } else if (token) {
      const result = await getSessionByToken(token);
      if (result) {
        sessionRecord = result.session as unknown as Record<string, unknown>;
        docId = String(sessionRecord.id ?? '');
      }
    }

    if (!sessionRecord || !docId) {
      return res.status(404).json({ error: 'Session not found' });
    }
    if (!assertOwner(sessionRecord as never, uid, res)) return;

    if (req.method === 'DELETE') {
      await getDb().collection('sessions').doc(docId).delete();
      return res.status(200).json({ deleted: true, id: docId });
    }

    const parsed = PatchSessionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
    }

    const { id: _ignored, ...updates } = parsed.data;
    const updated = { ...sessionRecord, ...updates, updatedAt: new Date().toISOString() };
    await saveSession(updated as never);
    return res.status(200).json({ session: updated });
  } catch (err) {
    console.error(req.method + ' /api/session error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}