import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useParams } from 'react-router-dom';
import { auth, signInWithGoogle, signOutUser } from '../lib/firebase.ts';

export default function Workspace() {
  const { token } = useParams();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  async function handleSignIn() {
    setError(null);
    try {
      await signInWithGoogle();
    } catch {
      setError('Sign-in failed. Please try again.');
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen p-8">
        <p className="text-slate-600">Checking authentication…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen p-8">
        <div className="mx-auto max-w-md rounded-lg border border-slate-200 p-6">
          <h1 className="text-2xl font-semibold">Workspace</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with your Google account to access this workspace.
          </p>
          <button
            type="button"
            onClick={handleSignIn}
            className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Sign in with Google
          </button>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Workspace</h1>
          <p className="mt-2 text-slate-600">Session token: {token}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-600">
            {user.displayName ?? user.email}
          </span>
          <button
            type="button"
            onClick={signOutUser}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
