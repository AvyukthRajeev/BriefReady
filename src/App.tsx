import { Route, Routes } from 'react-router-dom';
import Home from './pages/Home.tsx';
import Intake from './pages/Intake.tsx';
import Progress from './pages/Progress.tsx';
import Workspace from './pages/Workspace.tsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/intake/:token" element={<Intake />} />
      <Route path="/progress/:token" element={<Progress />} />
      <Route path="/workspace/:token" element={<Workspace />} />
    </Routes>
  );
}
