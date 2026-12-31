import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSessionByToken, saveSession } from './_lib/firebase.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { token, question } = (req.body ?? {}) as { token?: string; question?: string };

  if (!token || typeof token !== 'string') {
    return res.status(401).json({ error: 'Missing token' });
  }
  if (!question || !question.trim()) {
    return res.status(400).json({ error: 'Question is required' });
  }

  try {
    const result = await getSessionByToken(token);
    if (!result) {
      return res.status(403).json({ error: 'Forbidden: invalid session token' });
    }
    if (String(result.role) !== 'freelancer') {
      return res.status(403).json({ error: 'Forbidden: only freelancer can send follow-ups' });
    }

    const session = result.session as unknown as Record<string, unknown>;
    const existingFollowups = Array.isArray(session.followups) ? session.followups : [];
    const newFollowup = {
      id: randomBytes(8).toString('base64url'),
      question: question.trim(),
      createdAt: new Date().toISOString(),
      status: 'open',
    };

    const updatedSession = {
      ...session,
      followups: [...existingFollowups, newFollowup],
    };

    await saveSession(updatedSession as never);
    return res.status(200).json({ followup: newFollowup, session: updatedSession });
  } catch (err) {
    console.error('POST /api/followup error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}


