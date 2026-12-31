import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { Requirement } from '../shared/types.ts';
import { assertOwner, requireFreelancerUid } from './_lib/auth';
import { getSessionByToken, saveSession } from './_lib/firebase';

const RequirementBodySchema = z.object({
  token: z.string().min(1),
  requirementId: z.string().min(1),
  patch: z.object({
    question: z.string().min(1).optional(),
    answer: z.string().optional(),
    status: z.enum(['answered', 'deferred', 'open']).optional(),
  }),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const parsed = RequirementBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
  }

  const { token, requirementId, patch } = parsed.data;
  const lookup = await getSessionByToken(token);
  if (!lookup) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const { session, role } = lookup;
  if (role === 'freelancer' || role === 'workspace') {
    const uid = await requireFreelancerUid(req, res);
    if (!uid) return;
    if (!assertOwner(session, uid, res)) return;
  }

  const requirements: Requirement[] = [...(session.requirements ?? [])];
  const idx = requirements.findIndex((item) => item.id === requirementId);
  if (idx === -1) {
    return res.status(404).json({ error: 'Requirement not found' });
  }

  requirements[idx] = {
    ...requirements[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  } as Requirement;

  await saveSession({
    ...session,
    requirements,
  });

  return res.status(200).json({ ok: true, requirement: requirements[idx] });
}
