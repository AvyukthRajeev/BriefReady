import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from './_lib/firebase.js';
import { computeScopeHash, type ApprovalReceipt } from './_lib/receipt.js';
import { receiptStore } from './approve.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const id = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
  if (!id) {
    res.status(400).json({ error: 'Receipt id is required' });
    return;
  }

  let receipt: ApprovalReceipt | undefined = receiptStore.get(id);
  if (!receipt) {
    try {
      const snap = await getDb().collection('receipts').doc(id).get();
      if (snap.exists) {
        receipt = snap.data() as ApprovalReceipt;
      }
    } catch {
      // Allow demo/offline environments without Firestore credentials
    }
  }

  if (!receipt) {
    res.status(404).json({ error: 'Receipt not found' });
    return;
  }

  const recomputedHash = computeScopeHash(receipt.snapshot);
  const matches = recomputedHash === receipt.scopeHash;

  // Return read-only receipt with no personal data (no email/PII)
  res.status(200).json({
    id: receipt.id,
    approvedAt: receipt.approvedAt,
    scopeHash: receipt.scopeHash,
    recomputedHash,
    matches,
    snapshot: receipt.snapshot,
  });
}
