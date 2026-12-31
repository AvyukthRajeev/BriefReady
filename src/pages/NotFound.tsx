import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="relative z-10 flex min-h-screen items-center justify-center px-4 text-[#f4f6f9]">
      <div className="glass-card max-w-md rounded-3xl p-8 text-center">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#d4ff00]">
          404 · Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[#f4f6f9]">
          We couldn&rsquo;t find that page
        </h1>
        <p className="mt-2 text-sm text-[#8e9bae]">
          Check your invite link or return to the BriefReady workspace.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/"
            data-testid="not-found-home-link"
            aria-label="Go to BriefReady home"
            className="btn-premium rounded-xl px-5 py-2.5 text-sm"
          >
            Go to Home
          </Link>
          <Link
            to="/client"
            data-testid="not-found-client-link"
            aria-label="Open Client Chat"
            className="btn-glass rounded-xl px-5 py-2.5 text-sm"
          >
            Client Chat
          </Link>
        </div>
      </div>
    </main>
  );
}
