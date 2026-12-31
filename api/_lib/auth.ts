import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getAuth } from 'firebase-admin/auth';
import type { Session } from '../../shared/types.ts';
import { getAdminApp } from './firebase.js';

function extractBearerToken(req: VercelRequest): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export async function requireFreelancerUid(
  req: VercelRequest,
  res: VercelResponse,
): Promise<string | null> {
  const idToken = extractBearerToken(req);
  if (!idToken) {
    res.status(401).json({ error: 'Unauthorized: missing Bearer token' });
    return null;
  }

  try {
    const decoded = await getAuth(getAdminApp()).verifyIdToken(idToken);
    return decoded.uid;
  } catch {
    res.status(401).json({ error: 'Unauthorized: invalid or expired token' });
    return null;
  }
}

export function assertOwner(
  session: Session,
  uid: string,
  res: VercelResponse,
): boolean {
  if (session.ownerUid !== uid) {
    res.status(403).json({ error: 'Forbidden: you do not own this session' });
    return false;
  }
  return true;
}
