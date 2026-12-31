import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { CreateSessionResponse } from '../shared/api.ts';
import { requireFreelancerUid } from './_lib/auth.js';
import { createSession } from './_lib/firebase.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const uid = await requireFreelancerUid(req, res);
  if (!uid) return;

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
