import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './auth/AuthProvider';
import { MotionProvider } from './motion/MotionSystem';
import { SoundProvider } from './audio/SoundContext';
import './index.css';
import './world-theme.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SoundProvider><MotionProvider><AuthProvider><App /></AuthProvider></MotionProvider></SoundProvider>
  </StrictMode>
);
