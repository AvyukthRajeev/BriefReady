import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { ClientDoubtBot, type AssistantRole } from './components/ClientDoubtBot.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import Home from './pages/Home.tsx';
import NotFound from './pages/NotFound.tsx';

const Global3DBackground = lazy(() =>
  import('./components/Global3DBackground.tsx').then((m) => ({
    default: m.Global3DBackground,
  })),
);
const ClientChat = lazy(() => import('./pages/ClientChat.tsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.tsx'));
const Progress = lazy(() => import('./pages/Progress.tsx'));
const Proof = lazy(() => import('./pages/Proof.tsx'));
const Verify = lazy(() => import('./pages/Verify.tsx'));
const Workspace = lazy(() => import('./pages/Workspace.tsx'));

function shouldRender3DBackground(): boolean {
  if (typeof window === 'undefined') return false;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const lowEndCpu =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 2;
  return !reducedMotion && !lowEndCpu;
}

function GlobalHelpBot() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/workspace/')) {
    return null;
  }

  const role: AssistantRole = pathname.startsWith('/dashboard')
    ? 'freelancer'
    : pathname.startsWith('/client') || pathname.startsWith('/intake/') || pathname.startsWith('/progress/')
      ? 'client'
      : 'visitor';

  return <ClientDoubtBot role={role} />;
}

export default function App() {
  const show3D = shouldRender3DBackground();

  return (
    <ErrorBoundary>
      {show3D && (
        <Suspense fallback={null}>
          <Global3DBackground />
        </Suspense>
      )}
      <div className="relative z-10 overflow-x-clip">
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center text-sm text-[#8e9bae]">
              Loading BriefReady…
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/client" element={<ClientChat />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/intake/:token" element={<ClientChat />} />
            <Route path="/progress/:token" element={<Progress />} />
            <Route path="/proof" element={<Proof />} />
            <Route path="/verify/:id" element={<Verify />} />
            <Route path="/workspace/:token" element={<Workspace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>
      <GlobalHelpBot />
    </ErrorBoundary>
  );
}
