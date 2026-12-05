import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { StorageService } from './services/storage';
import { applyThemeToDocument } from './services/theme';

applyThemeToDocument(StorageService.getSettings().themeMode);

// Registrar Service Worker para PWA Offline-First
registerSW({
  immediate: true
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
