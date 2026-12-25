import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './auth/AuthProvider';
import { MotionProvider } from './motion/MotionSystem';
import { SoundProvider } from './audio/SoundContext';
import { WorldProvider } from './world/WorldContext';
import { WorldLayer } from './world/WorldLayer';
import { UserWorldProfileProvider } from './world/UserWorldProfile';
import { ThemeToggle } from './theme/ThemeToggle';
import './index.css';
import './world-theme.css';
import './world/world.css';
import './theme/theme.css';
import './theme/dark.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SoundProvider><WorldProvider><WorldLayer /><div className="world-content"><MotionProvider><AuthProvider><UserWorldProfileProvider><App /></UserWorldProfileProvider></AuthProvider></MotionProvider></div><ThemeToggle /></WorldProvider></SoundProvider>
  </StrictMode>
);
