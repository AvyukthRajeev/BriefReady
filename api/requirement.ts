import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { UpdateRequirementResponse } from '../shared/api.ts';
import type { Session, Status } from '../shared/types.ts';
import { assertOwner, requireFreelancerUid } from './_lib/auth.js';
import { getSessionByToken, saveSession } from './_lib/firebase.js';

const UpdateRequirementSchema = z.object({
  token: z.string().min(1),
  id: z.string().min(1),
  value: z.string().trim().min(1).optional(),
  status: z
    .enum([
      'CONFIRMED',
      'UNCLEAR',
      'MISSING',
      'UNVERIFIED',
      'CLARIFIED_PENDING_REVIEW',
    ])
    .optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const uid = await requireFreelancerUid(req, res);
  if (!uid) return;

  const parsed = UpdateRequirementSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request body' });
  }

  const { token, id, value, status } = parsed.data;
  if (value === undefined && status === undefined) {
    return res.status(400).json({ error: 'Provide value or status to update' });
  }

  try {
    const lookup = await getSessionByToken(token);
    if (!lookup) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const role = String(lookup.role);
    if (role !== 'workspace' && role !== 'freelancer') {
      return res.status(403).json({ error: 'Forbidden: workspace access required' });
    }
    if (!assertOwner(lookup.session, uid, res)) return;

    const exists = lookup.session.requirements.some((r) => r.id === id);
    if (!exists) {
      return res.status(404).json({ error: 'Requirement not found' });
    }

    const updatedRequirements = lookup.session.requirements.map((r) =>
      r.id === id
        ? {
            ...r,
            ...(value !== undefined ? { value } : {}),
            ...(status !== undefined ? { status: status as Status } : {}),
            ...(status === 'CONFIRMED' ? { aiFallback: false } : {}),
          }
        : r,
    );

    const updatedSession: Session = {
      ...lookup.session,
      requirements: updatedRequirements,
    };

    await saveSession(updatedSession);
    const response: UpdateRequirementResponse = { session: updatedSession };
    return res.status(200).json(response);
  } catch (err) {
    console.error('POST /api/requirement error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
