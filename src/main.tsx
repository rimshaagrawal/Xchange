import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './auth/AuthProvider';
import { MotionProvider } from './motion/MotionSystem';
import { SoundToggle } from './sound/SoundToggle';
import { installSoundEffects } from './sound/sfx';
import './index.css';
import './world-theme.css';

installSoundEffects();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionProvider><AuthProvider><App /></AuthProvider></MotionProvider>
    <SoundToggle />
  </StrictMode>
);
