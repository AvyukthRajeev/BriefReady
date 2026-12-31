import { createHash, randomBytes } from 'node:crypto';
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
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

const SESSIONS_COLLECTION = 'sessions';
const TOKEN_HASH_COLLECTION = 'tokenHashes';

export function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'Missing Firebase Admin env vars: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY',
    );
  }

  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

export function getDb(): Firestore {
  return getFirestore(getAdminApp());
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateToken(): string {
  return randomBytes(24).toString('base64url');
}

export async function createSession(ownerUid = ''): Promise<CreatedSessionTokens> {
  const db = getDb();
  const id = randomBytes(12).toString('base64url');
  const now = new Date().toISOString();

  const intakeToken = generateToken();
  const progressToken = generateToken();
  const freelancerToken = generateToken();

  const session = {
    id,
    ownerUid,
    stage: 'intake',
    createdAt: now,
    updatedAt: now,
    status: 'draft',
    requirements: [],
    tasks: [],
    messages: [],
    followups: [],
  } as unknown as Session;

  const batch = db.batch();
  batch.set(db.collection(SESSIONS_COLLECTION).doc(id), session);

  const tokenEntries: Array<{ token: string; role: SessionRole }> = [
    { token: intakeToken, role: 'intake' as SessionRole },
    { token: progressToken, role: 'progress' as SessionRole },
    { token: freelancerToken, role: 'workspace' as SessionRole },
  ];

  for (const entry of tokenEntries) {
    batch.set(db.collection(TOKEN_HASH_COLLECTION).doc(hashToken(entry.token)), {
      sessionId: id,
      role: entry.role,
      createdAt: now,
    });
  }

  await batch.commit();

  return { session, intakeToken, progressToken, freelancerToken };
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
