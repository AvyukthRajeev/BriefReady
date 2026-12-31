import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getDb, saveSession } from './_lib/firebase.js';
import { requireFreelancerUid } from './_lib/auth.js';

interface ChatPreviewItem {
  text?: string;
  content?: string;
  createdAt?: string;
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

  if (req.method === 'POST') {
    const parsed = CreateSessionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
    }

    try {
      const now = new Date().toISOString();
      const id = randomBytes(9).toString('base64url');
      const intakeToken = randomBytes(18).toString('base64url');
      const meta = parsed.data;

      const session = {
        id,
        ownerUid: uid,
        intakeToken,
        title: meta.title ?? 'Untitled Project',
        clientName: meta.clientName ?? '',
        projectType: meta.projectType ?? '',
        priority: meta.priority ?? 'medium',
        deadline: meta.deadline ?? null,
        stage: 'draft',
        progress: meta.progress ?? 0,
        nextAction: meta.nextAction ?? '',
        frozen: meta.frozen ?? false,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };

      await saveSession(session as never);
      return res.status(201).json({ session });
    } catch (err) {
      console.error('POST /api/sessions error:', err);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }

  try {
    const db = getDb();
    const snap = await db
      .collection('sessions')
      .where('ownerUid', '==', uid)
      .orderBy('updatedAt', 'desc')
      .get();

    const sessions = snap.docs.map((doc) => {
      const data = doc.data() as Record<string, unknown>;
      const messages = Array.isArray(data.messages) ? (data.messages as ChatPreviewItem[]) : [];
      const lastMsg = messages[messages.length - 1];
      const preview = lastMsg?.text ?? lastMsg?.content ?? '';

      return {
        id: (data.id as string) ?? doc.id,
        title: (data.title as string) ?? (data.projectTitle as string) ?? 'Untitled Project',
        clientName: (data.clientName as string) ?? '',
        projectType: (data.projectType as string) ?? '',
        priority: (data.priority as string) ?? 'medium',
        deadline: (data.deadline as string | null) ?? null,
        nextAction: (data.nextAction as string) ?? '',
        frozen: Boolean(data.frozen),
        stage: (data.stage as string) ?? (data.status as string) ?? 'draft',
        progress: typeof data.progress === 'number' ? data.progress : 0,
        updatedAt: (data.updatedAt as string) ?? null,
        lastMessagePreview: String(preview).slice(0, 140),
      };
    });

    return res.status(200).json({ sessions });
  } catch (err) {
    console.error('GET /api/sessions error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}