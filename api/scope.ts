import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { Session } from '../shared/types.ts';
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
    text: z.string().min(1),
  }),
]);

interface FrozenScopeRecord {
  version: 1;
  frozenAt: string;
  baseline: string | Session;
}

// Replace with your repo's persistent session/scope store in api/_lib.
const scopeStore = new Map<string, FrozenScopeRecord>();

function resolveWorkspaceSession(
  token: string
): { ok: true; sessionId: string; session?: Session } | { ok: false; status: number; error: string } {
  // TODO: Wire to api/_lib session lookup and verify role === 'workspace' (owner only).
  if (!token.trim()) {
    return { ok: false, status: 401, error: 'Missing workspace token' };
  }
  return { ok: false, status: 501, error: 'Workspace session store not wired in api/_lib yet' };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const parsed = ScopeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
  }

  const auth = resolveWorkspaceSession(parsed.data.token);
  if (auth.ok === false) {
    const failed = auth as { ok: false; status: number; error: string };
    return res.status(failed.status).json({ error: failed.error });
  }

  const { sessionId, session } = auth;

  if (parsed.data.action === 'freeze') {
    const existing = scopeStore.get(sessionId);
    if (existing) {
      return res.status(409).json({
        error: 'Brief v1 is already frozen',
        version: existing.version,
        frozenAt: existing.frozenAt,
      });
    }

    const baseline = parsed.data.briefSnapshot ?? session;
    if (!baseline) {
      return res.status(400).json({ error: 'No brief snapshot available to freeze' });
    }

    const record: FrozenScopeRecord = {
      version: 1,
      frozenAt: new Date().toISOString(),
      baseline,
    };
    scopeStore.set(sessionId, record);

    return res.status(200).json({
      ok: true,
      action: 'freeze',
      version: record.version,
      frozenAt: record.frozenAt,
    });
  }

  const record = scopeStore.get(sessionId);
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

