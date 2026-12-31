import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { CreateSessionResponse } from '../shared/api.ts';
import { requireFreelancerUid } from './_lib/auth.js';
import { createSession, getDb, saveSession } from './_lib/firebase.js';

interface ChatPreviewItem {
  text?: string;
  content?: string;
}

const CreateSessionSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  clientName: z.string().trim().max(160).optional(),
  projectType: z.string().trim().max(120).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  deadline: z.string().trim().max(64).optional(),
  progress: z.number().min(0).max(100).optional(),
  nextAction: z.string().trim().max(400).optional(),
  frozen: z.boolean().optional(),
});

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
            clientName: (data.clientName as string) ?? '',
            projectType: (data.projectType as string) ?? '',
            priority: (data.priority as string) ?? 'medium',
            deadline: (data.deadline as string | null) ?? null,
            nextAction: (data.nextAction as string) ?? '',
            frozen: Boolean(data.frozen),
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

  const parsed = CreateSessionSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: 'Invalid request', details: parsed.error.flatten() });
  }

  try {
    // Always use createSession(uid) so SHA-256 hashed tokens are stored in tokenHashes.
    const created = await createSession(uid);
    const meta = parsed.data;
    if (Object.keys(meta).length > 0) {
      await saveSession({
        ...created.session,
        ...meta,
      } as never);
    }

    const response: CreateSessionResponse & { id: string } = {
      id: created.session.id,
      intakeToken: created.intakeToken,
      workspaceToken: created.freelancerToken,
    };
    return res.status(200).json(response);
  } catch (err) {
    console.error('POST /api/sessions error:', err);
    return res.status(500).json({ error: 'Failed to create session' });
  }
}
