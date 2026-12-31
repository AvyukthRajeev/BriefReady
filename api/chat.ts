import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getSessionByToken, saveSession } from './_lib/firebase.js';

const ChatRequestSchema = z.object({
  token: z.string().trim().min(1, 'Missing token'),
  text: z.string().trim().min(1, 'Message text is required').max(4000, 'Message text too long'),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const parsed = ChatRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const hasTokenError = parsed.error.issues.some((i) => i.path[0] === 'token');
    return res.status(hasTokenError ? 401 : 400).json({
      error: hasTokenError ? 'Missing token' : 'Invalid request',
      details: parsed.error.flatten(),
    });
  }

  const { token, text } = parsed.data;

  try {
    const result = await getSessionByToken(token);
    if (!result) {
      return res.status(403).json({ error: 'Forbidden: invalid session token' });
    }

    const role = String(result.role);
    if (role === 'progress') {
      return res.status(403).json({ error: 'Forbidden: read-only progress token' });
    }
    const derivedSender: 'freelancer' | 'client' =
      role === 'freelancer' || role === 'workspace' ? 'freelancer' : 'client';

    const session = result.session as unknown as Record<string, unknown>;
    const existingMessages = Array.isArray(session.messages) ? session.messages : [];

    const message = {
      id: randomBytes(8).toString('base64url'),
      kind: 'chat' as const,
      from: derivedSender,
      sender: derivedSender,
      text,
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
