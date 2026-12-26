import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/schibsted-grotesk/400.css';
import '@fontsource/schibsted-grotesk/500.css';
import '@fontsource/schibsted-grotesk/600.css';
import '@fontsource/schibsted-grotesk/700.css';
import '@fontsource/big-shoulders-display/700';
import '@fontsource/big-shoulders-display/800';
import App from './App';
import './index.css';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import { StorageService } from './services/storage';
import { applyThemeToDocument } from './services/theme';
import { notifyNativeAppReady } from './services/otaUpdater';

const initialSettings = StorageService.getSettings();
applyThemeToDocument(initialSettings.themeMode, {
  glassEnabled: initialSettings.glassEnabled,
  glassOpacity: initialSettings.glassOpacity
});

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
