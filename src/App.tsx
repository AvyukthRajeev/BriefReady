import { Route, Routes, useLocation } from 'react-router-dom';
import { ClientDoubtBot, type AssistantRole } from './components/ClientDoubtBot.tsx';
import { Global3DBackground } from './components/Global3DBackground.tsx';
import ClientChat from './pages/ClientChat.tsx';
import Dashboard from './pages/Dashboard.tsx';
import Home from './pages/Home.tsx';
import Intake from './pages/Intake.tsx';
import Progress from './pages/Progress.tsx';
import Workspace from './pages/Workspace.tsx';

function GlobalHelpBot() {
  const { pathname } = useLocation();
  // Intake and Workspace already mount ClientDoubtBot with full session context.
  if (pathname.startsWith('/intake/') || pathname.startsWith('/workspace/')) {
    return null;
  }

  const role: AssistantRole = pathname.startsWith('/dashboard')
    ? 'freelancer'
    : pathname.startsWith('/client') || pathname.startsWith('/progress/')
      ? 'client'
      : 'visitor';

  return <ClientDoubtBot role={role} />;
}

export default function App() {
  return (
    <>
      <Global3DBackground />
      <div className="relative z-10 overflow-x-clip">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/client" element={<ClientChat />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/intake/:token" element={<Intake />} />
          <Route path="/progress/:token" element={<Progress />} />
          <Route path="/workspace/:token" element={<Workspace />} />
        </Routes>
      </div>
      <GlobalHelpBot />
    </>
  );
}
