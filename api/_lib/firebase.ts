import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import type { SessionRole } from '../../shared/api.ts';
import type { Session } from '../../shared/types.ts';

export interface CreatedSessionTokens {
  session: Session;
  intakeToken: string;
  workspaceToken: string;
}

export interface SessionLookupResult {
  session: Session;
  role: SessionRole;
}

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
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });
}

export async function createSession(
  _ownerUid: string,
): Promise<CreatedSessionTokens> {
  throw new Error('Not Implemented: createSession');
}

export async function getSessionByToken(
  _token: string,
): Promise<SessionLookupResult | null> {
  throw new Error('Not Implemented: getSessionByToken');
}

export async function saveSession(_session: Session): Promise<void> {
  throw new Error('Not Implemented: saveSession');
}
