import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { Session } from '../shared/types.ts';
import { assertOwner, requireFreelancerUid } from './_lib/auth';
import { getSessionByToken, saveSession } from './_lib/firebase';
import { diffScope } from './_lib/scopeDiff';

const ScopeRequestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('freeze'),
    token: z.string().min(1),
    briefSnapshot: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal('check'),
    token: z.string().min(1),
    text: z.string().min(1),
  }),
]);

interface FrozenScopeRecord {
  version: 1;
  frozenAt: string;
  baseline: string | Session;
}

type SessionWithScope = Session & { frozenScope?: FrozenScopeRecord };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const parsed = ScopeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
  }

  const lookup = await getSessionByToken(parsed.data.token);
  if (!lookup) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const { session, role } = lookup;
  if (role !== 'freelancer' && role !== 'workspace') {
    return res.status(403).json({ error: 'Workspace or freelancer access required' });
  }

  const uid = await requireFreelancerUid(req, res);
  if (!uid) return;
  if (!assertOwner(session, uid, res)) return;

  const sessionWithScope = session as SessionWithScope;

  if (parsed.data.action === 'freeze') {
    if (sessionWithScope.frozenScope) {
      return res.status(409).json({
        error: 'Brief v1 is already frozen',
        version: sessionWithScope.frozenScope.version,
        frozenAt: sessionWithScope.frozenScope.frozenAt,
      });
    }

    const baseline = parsed.data.briefSnapshot ?? session;
    const record: FrozenScopeRecord = {
      version: 1,
      frozenAt: new Date().toISOString(),
      baseline,
    };

    await saveSession({
      ...session,
      frozenScope: record,
    } as Session);

    return res.status(200).json({
      ok: true,
      action: 'freeze',
      version: record.version,
      frozenAt: record.frozenAt,
    });
  }

  const record = sessionWithScope.frozenScope;
  if (!record) {
    return res.status(409).json({ error: 'Brief v1 has not been frozen yet' });
  }

  const diff = diffScope(record.baseline, parsed.data.text);
  return res.status(200).json({
    ok: true,
    action: 'check',
    baselineVersion: record.version,
    frozenAt: record.frozenAt,
    diff,
  });
}
