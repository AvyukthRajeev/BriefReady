import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  type Auth,
  type UserCredential,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

function getFirebaseAuth(): Auth {
  if (!isFirebaseConfigured) {
    throw new Error(
      'Firebase is not configured yet. Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID to .env.local.',
    );
  }
  if (!cachedApp) {
    cachedApp = initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  return cachedAuth;
}

export async function getIdToken(): Promise<string | null> {
  if (!isFirebaseConfigured || !cachedAuth?.currentUser) return null;
  return cachedAuth.currentUser.getIdToken();
}

export async function signInWithGoogle(): Promise<UserCredential> {
  const auth = getFirebaseAuth();
  return signInWithPopup(auth, new GoogleAuthProvider());
}

export async function signInWithGithub(): Promise<UserCredential> {
  const auth = getFirebaseAuth();
  return signInWithPopup(auth, new GithubAuthProvider());
}

export async function signInWithApple(): Promise<UserCredential> {
  const auth = getFirebaseAuth();
  return signInWithPopup(auth, new OAuthProvider('apple.com'));
}
