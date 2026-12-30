import type { SessionRole } from '../../shared/api.ts';
import type { Session } from '../../shared/types.ts';

export interface CreatedSessionTokens {
  session: Session;
  intakeToken: string;
  progressToken: string;
  freelancerToken: string;
}

export interface SessionLookupResult {
  session: Session;
  role: SessionRole;
}

export async function createSession(): Promise<CreatedSessionTokens> {
  throw new Error('Not Implemented: createSession');
}

export async function getSessionByToken(
  token: string,
): Promise<SessionLookupResult | null> {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const db = getDb();
  const tokenDoc = await db.collection(TOKEN_HASH_COLLECTION).doc(hashToken(token)).get();
  if (!tokenDoc.exists) {
    return null;
  }

  const data = tokenDoc.data() as { sessionId: string; role: SessionRole };
  const sessionDoc = await db.collection(SESSIONS_COLLECTION).doc(data.sessionId).get();
  if (!sessionDoc.exists) {
    return null;
  }

  return {
    session: sessionDoc.data() as Session,
    role: data.role,
  };
}

export async function saveSession(session: Session): Promise<void> {
  const db = getDb();
  const id = (session as unknown as { id: string }).id;
  if (!id) {
    throw new Error('Session is missing an id');
  }

  const payload = {
    ...session,
    updatedAt: new Date().toISOString(),
  };

  await db.collection(SESSIONS_COLLECTION).doc(id).set(payload, { merge: true });
}
