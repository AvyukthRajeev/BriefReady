import { Route, Routes, useLocation } from 'react-router-dom';
import { ClientDoubtBot, type AssistantRole } from './components/ClientDoubtBot.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Global3DBackground } from './components/Global3DBackground.tsx';
import ClientChat from './pages/ClientChat.tsx';
import Dashboard from './pages/Dashboard.tsx';
import Home from './pages/Home.tsx';
import NotFound from './pages/NotFound.tsx';
import Progress from './pages/Progress.tsx';
import Proof from './pages/Proof.tsx';
import Verify from './pages/Verify.tsx';
import Workspace from './pages/Workspace.tsx';

function GlobalHelpBot() {
  const { pathname } = useLocation();
  // Workspace already mounts ClientDoubtBot with full session context.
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
  return (
    <ErrorBoundary>
      <Global3DBackground />
      <div className="relative z-10 overflow-x-clip">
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
      </div>
      <GlobalHelpBot />
    </ErrorBoundary>
  );
}
