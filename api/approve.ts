import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getDb, getSessionByToken, saveSession } from './_lib/firebase.js';
import { buildFrozenSnapshot, computeScopeHash, type ApprovalReceipt } from './_lib/receipt.js';
import { RequirementsArraySchema } from './_lib/schema.js';

const ApproveBodySchema = z.object({
  token: z.string().trim().min(1),
  approverName: z.string().trim().min(1).max(80),
  requirements: RequirementsArraySchema.optional(),
});

// In-memory receipt cache for demo & quick verification
export const receiptStore = new Map<string, ApprovalReceipt>();

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const parsed = ApproveBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Approver name and token are required.' });
    return;
  }

  const { token, approverName, requirements: inlineReqs } = parsed.data;
  let sessionId = token;
  let reqs = inlineReqs ?? [];

  if (token !== 'demo-intake' && token !== 'demo-workspace') {
    const lookup = await getSessionByToken(token);
    if (!lookup) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    if (String(lookup.role) === 'progress') {
      res.status(403).json({ error: 'Forbidden: read-only progress token' });
      return;
    }
    sessionId = lookup.session.id;
    reqs = inlineReqs ?? lookup.session.requirements;
  }

  const { snapshot, blockingItems } = buildFrozenSnapshot(sessionId, reqs);
  if (blockingItems.length > 0) {
    res.status(409).json({
      error: `Cannot approve Brief v1: ${blockingItems.length} unresolved blocking item(s) remain. Defer or resolve them first.`,
      blockingIds: blockingItems.map((b) => b.id),
    });
    return;
  }

  const scopeHash = computeScopeHash(snapshot);
  const receipt: ApprovalReceipt = {
    id: `rcpt-${randomUUID().slice(0, 8)}`,
    sessionId,
    approverName,
    approvedAt: new Date().toISOString(),
    scopeHash,
    snapshot,
  };

  receiptStore.set(receipt.id, receipt);

  try {
    await getDb().collection('receipts').doc(receipt.id).set(receipt);
  } catch {
    // Allow demo/offline environments without Firestore credentials
  }

  if (token !== 'demo-intake' && token !== 'demo-workspace') {
    const lookup = await getSessionByToken(token);
    if (lookup) {
      await saveSession({
        ...lookup.session,
        approvalReceipt: receipt,
      } as unknown as typeof lookup.session);
    }
  }

  res.status(200).json({ ok: true, receipt });
}
