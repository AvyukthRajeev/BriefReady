import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getAuth } from 'firebase-admin/auth';
import { getDb } from './firebase';

/**
 * Verifies the Firebase ID token from the Authorization: Bearer <idToken> header.
 * Sends a 401 and returns null if missing or invalid.
 */
export async function requireFreelancerUid(
  req: VercelRequest,
  res: VercelResponse,
): Promise<string | null> {
  // Ensure Firebase Admin app is initialized via getDb()
  getDb();

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token' });
    return null;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Empty ID token' });
    return null;
  }

  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    return decoded.uid;
  } catch (err) {
    console.error('verifyIdToken failed:', err);
    res.status(401).json({ error: 'Invalid or expired ID token' });
    return null;
  }
}

/**
 * Checks that the authenticated user owns the session.
 * Sends a 403 and returns false if not.
 */
export function assertOwner(
  session: unknown,
  uid: string,
  res: VercelResponse,
): boolean {
  const ownerUid = (session as Record<string, unknown> | null | undefined)?.ownerUid;
  if (!ownerUid || ownerUid !== uid) {
    res.status(403).json({ error: 'Forbidden: you do not own this workspace' });
    return false;
  }
  return true;
}
