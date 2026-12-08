import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initSocialStore } from './net/socialStore';
import { initCallManager } from './net/callManager';
import { initProximityVoice } from './net/proximityVoice';

// Liga os handlers do telemóvel antes de o Socket.IO arrancar.
initSocialStore();
initCallManager();
initProximityVoice();

// Register PWA service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
