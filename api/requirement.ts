import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireFreelancerUid } from './_lib/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const uid = await requireFreelancerUid(req, res);
  if (!uid) return;

  res.status(501).json({ error: 'Not Implemented' });
}
