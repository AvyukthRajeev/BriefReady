import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from '../lib/firebase.ts';
import { apiFetch } from '../lib/api.ts';

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  async function handleSignIn() {
    setStatusMessage(null);
    try {
      await signInWithGoogle();
    } catch {
      setStatusMessage('Sign-in failed. Please try again.');
    }
  }

  async function handleNewProject() {
    setStatusMessage(null);
    if (!user) {
      await handleSignIn();
      return;
    }

    try {
      const response = await apiFetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        requireAuth: true,
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setStatusMessage(body?.error ?? `Request failed (${response.status})`);
        return;
      }
      setStatusMessage('Session created.');
    } catch {
      setStatusMessage('Unable to create a new project right now.');
    }
  }

  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">BriefReady</h1>
            <p className="mt-2 text-slate-600">Scaffold placeholder — Home</p>
          </div>

          {!loading && user ? (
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
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Sign in with Google
            </button>
          )}
        </div>

        <section className="mt-8 rounded-lg border border-slate-200 p-6">
          <h2 className="text-lg font-medium">Freelancer Actions</h2>
          <p className="mt-1 text-sm text-slate-600">
            {user
              ? 'Signed in. You can create a new client intake session.'
              : 'Sign in with Google to create a new project or open your workspace.'}
          </p>
          <button
            type="button"
            onClick={handleNewProject}
            disabled={loading || !user}
            className="mt-4 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            New project
          </button>
          {statusMessage && (
            <p className="mt-3 text-sm text-slate-700">{statusMessage}</p>
          )}
        </section>
      </div>
    </main>
  );
}
