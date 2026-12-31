import { Route, Routes } from 'react-router-dom';
import { Global3DBackground } from './components/Global3DBackground.tsx';
import Home from './pages/Home.tsx';
import Intake from './pages/Intake.tsx';
import Workspace from './pages/Workspace.tsx';

export default function App() {
  return (
    <>
      <Global3DBackground />
      <div className="relative z-10">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/intake/:token" element={<Intake />} />
          <Route path="/workspace/:token" element={<Workspace />} />
        </Routes>
      </div>
    </>
  );
}
