import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { Session } from '../shared/types.ts';
import { assertOwner, requireFreelancerUid } from './_lib/auth.js';
import { getSessionByToken, saveSession } from './_lib/firebase.js';
import { exceedsMaxInput, MAX_INPUT_CHARS } from './_lib/sanitize.js';
import { diffScope } from './_lib/scopeDiff.js';

const ScopeRequestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('freeze'),
    token: z.string().min(1),
    briefSnapshot: z.string().min(1).optional(),
  }),
  z.object({
    action: z.literal('check'),
    token: z.string().min(1),
    text: z.string().trim().min(1),
  }),
]);

interface FrozenScopeRecord {
  version: 1;
  frozenAt: string;
  baseline: string | Session;
}

type SessionWithScope = Session & {
  frozenScope?: FrozenScopeRecord;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const uid = await requireFreelancerUid(req, res);
  if (!uid) return;

  if (
    req.body &&
    typeof req.body === 'object' &&
    'text' in req.body &&
    typeof (req.body as { text?: unknown }).text === 'string' &&
    exceedsMaxInput((req.body as { text: string }).text)
  ) {
    return res.status(413).json({
      error: `Scope text exceeds maximum length of ${MAX_INPUT_CHARS} characters.`,
    });
  }

  const parsed = ScopeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid request',
      details: parsed.error.flatten(),
    });
  }

  try {
    const lookup = await getSessionByToken(parsed.data.token);
    if (!lookup) {
      return res.status(404).json({ error: 'Session not found' });
    }
    const role = String(lookup.role);
    if (role !== 'workspace' && role !== 'freelancer') {
      return res.status(403).json({ error: 'Forbidden: workspace access required' });
    }
    if (!assertOwner(lookup.session, uid, res)) return;

    const session = lookup.session as SessionWithScope;

    if (parsed.data.action === 'freeze') {
      if (session.frozenScope) {
        return res.status(409).json({
          error: 'Brief v1 is already frozen',
          version: session.frozenScope.version,
          frozenAt: session.frozenScope.frozenAt,
        });
      }

      const baseline = parsed.data.briefSnapshot ?? lookup.session;
      const record: FrozenScopeRecord = {
        version: 1,
        frozenAt: new Date().toISOString(),
        baseline,
      };

      const updated: SessionWithScope = {
        ...session,
        frozenScope: record,
      };
      await saveSession(updated as Session);

      return res.status(200).json({
        ok: true,
        action: 'freeze',
        version: record.version,
        frozenAt: record.frozenAt,
      });
    }

    if (!session.frozenScope) {
      return res.status(409).json({ error: 'Brief v1 has not been frozen yet' });
    }

    const diff = diffScope(session.frozenScope.baseline, parsed.data.text);
    return res.status(200).json({
      ok: true,
      action: 'check',
      baselineVersion: session.frozenScope.version,
      frozenAt: session.frozenScope.frozenAt,
      diff,
    });
  } catch (err) {
    console.error('POST /api/scope error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
