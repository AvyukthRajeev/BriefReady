import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSessionByToken, saveSession } from './_lib/firebase.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { token, text, sender } = (req.body ?? {}) as {
    token?: string;
    text?: string;
    sender?: 'client' | 'freelancer';
  };

  if (!token || typeof token !== 'string') {
    return res.status(401).json({ error: 'Missing token' });
  }
  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'Message text is required' });
  }

  try {
    const result = await getSessionByToken(token);
    if (!result) {
      return res.status(403).json({ error: 'Forbidden: invalid session token' });
    }

    const session = result.session as unknown as Record<string, unknown>;
    const existingMessages = Array.isArray(session.messages) ? session.messages : [];
    const roleSender =
      sender === 'client' || sender === 'freelancer'
        ? sender
        : String(result.role) === 'freelancer' || String(result.role) === 'workspace'
          ? 'freelancer'
          : 'client';

    const message = {
      id: randomBytes(8).toString('base64url'),
      kind: 'chat' as const,
      sender: roleSender,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };

    const updatedSession = {
      ...session,
      messages: [...existingMessages, message],
    };

    await saveSession(updatedSession as never);
    return res.status(200).json({ message, session: updatedSession });
  } catch (err) {
    console.error('POST /api/chat error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
