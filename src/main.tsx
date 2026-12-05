import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import { StorageService } from './services/storage';
import { applyThemeToDocument } from './services/theme';
import { notifyNativeAppReady } from './services/otaUpdater';

applyThemeToDocument(StorageService.getSettings().themeMode);

// Notifica @capgo/capacitor-updater no startup nativo para confirmar bundle saudável (rollback seguro)
void notifyNativeAppReady();

// Registrar Service Worker apenas no modo Web/PWA (evita conflito com bundles OTA no Capacitor)
if (!Capacitor.isNativePlatform()) {
  registerSW({
    immediate: true
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
