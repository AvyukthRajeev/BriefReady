import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { CreateSessionResponse } from '../shared/api.ts';
import { requireFreelancerUid } from './_lib/auth.js';
import { createSession, getDb } from './_lib/firebase.js';

interface ChatPreviewItem {
  text?: string;
  content?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const uid = await requireFreelancerUid(req, res);
  if (!uid) return;

  if (req.method === 'GET') {
    try {
      const db = getDb();
      const snap = await db
        .collection('sessions')
        .where('ownerUid', '==', uid)
        .get();

      const sessions = snap.docs
        .map((doc) => {
          const data = doc.data() as Record<string, unknown>;
          const messages = Array.isArray(data.messages)
            ? (data.messages as ChatPreviewItem[])
            : [];
          const lastMsg = messages[messages.length - 1];
          const preview = lastMsg?.text ?? lastMsg?.content ?? '';

          return {
            id: (data.id as string) ?? doc.id,
            title:
              (data.title as string) ??
              (data.projectTitle as string) ??
              'Untitled Project',
            stage:
              (data.stage as string) ?? (data.status as string) ?? 'intake',
            progress: typeof data.progress === 'number' ? data.progress : 0,
            updatedAt: (data.updatedAt as string) ?? null,
            lastMessagePreview: String(preview).slice(0, 140),
          };
        })
        .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));

      return res.status(200).json({ sessions });
    } catch (err) {
      console.error('GET /api/sessions error:', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }

  try {
    const created = await createSession(uid);
    const response: CreateSessionResponse = {
      intakeToken: created.intakeToken,
      workspaceToken: created.freelancerToken,
    };
    return res.status(200).json(response);
  } catch (err) {
    console.error('POST /api/sessions error:', err);
    return res.status(500).json({ error: 'Failed to create session' });
  }
}
