import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSessionByToken } from './_lib/firebase';
import { assertOwner, requireFreelancerUid } from './_lib/auth';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const token =
    typeof req.query.token === 'string'
      ? req.query.token
      : typeof req.headers.authorization === 'string'
        ? req.headers.authorization.replace(/^Bearer\s+/i, '')
        : '';

  if (!token) {
    return res.status(401).json({ error: 'Missing token' });
  }

  try {
    const result = await getSessionByToken(token);
    if (!result) {
      return res.status(403).json({ error: 'Forbidden: invalid session token' });
    }

    const { session, role } = result;
    const normalizedRole = String(role);

    // Workspace / legacy freelancer requires Firebase Auth + ownership check
    if (normalizedRole === 'workspace' || normalizedRole === 'freelancer') {
      const uid = await requireFreelancerUid(req, res);
      if (!uid) return;
      if (!assertOwner(session, uid, res)) return;

      return res.status(200).json({ role, session });
    }

    // Client roles get chat/messages + requirements + progress only (hide internal tasks)
    const { tasks: _hiddenTasks, ...clientSafeSession } = session as unknown as Record<string, unknown>;
    return res.status(200).json({ role, session: clientSafeSession });
  } catch (err) {
    console.error('GET /api/session error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
