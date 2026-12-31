import { createHash } from 'node:crypto';
import { getDb } from './firebase.js';

const memoryStore = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: string;
}

/**
 * Distributed rate limiter backed by Firestore transactions across serverless
 * instances, with an automatic in-memory fallback when Firestore is not configured.
 */
export async function checkDistributedRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const docId = createHash('sha256').update(bucketKey).digest('hex').slice(0, 32);

  try {
    const db = getDb();
    const ref = db.collection('rateLimits').doc(docId);
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists
        ? (snap.data() as { count?: number; resetAt?: number })
        : null;

      if (!data || !data.resetAt || now > data.resetAt) {
        const nextReset = now + windowMs;
        tx.set(ref, { count: 1, resetAt: nextReset });
        return {
          allowed: true,
          remaining: Math.max(0, maxRequests - 1),
          resetAt: new Date(nextReset).toISOString(),
        };
      }

      const currentCount = data.count ?? 0;
      if (currentCount >= maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          resetAt: new Date(data.resetAt).toISOString(),
        };
      }

      const nextCount = currentCount + 1;
      tx.update(ref, { count: nextCount });
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - nextCount),
        resetAt: new Date(data.resetAt).toISOString(),
      };
    });
  } catch {
    // In-memory fallback for local/test environments without Firestore
    const entry = memoryStore.get(docId);
    if (!entry || now > entry.resetAt) {
      const nextReset = now + windowMs;
      memoryStore.set(docId, { count: 1, resetAt: nextReset });
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - 1),
        resetAt: new Date(nextReset).toISOString(),
      };
    }
    if (entry.count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(entry.resetAt).toISOString(),
      };
    }
    entry.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - entry.count),
      resetAt: new Date(entry.resetAt).toISOString(),
    };
  }
}
