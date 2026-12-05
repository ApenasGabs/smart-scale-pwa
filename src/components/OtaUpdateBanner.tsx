import React, { useState } from 'react';
import { Download, ExternalLink, RefreshCw, Smartphone, X } from 'lucide-react';
import { OtaUpdateState } from '../services/otaUpdater';

interface OtaUpdateBannerProps {
  state: OtaUpdateState;
  onApplyUpdate: () => void;
}

export const OtaUpdateBanner: React.FC<OtaUpdateBannerProps> = ({ state, onApplyUpdate }) => {
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  if (state.status === 'native-update-available' && state.remoteManifest) {
    const key = `native-${state.remoteManifest.nativeVersion}`;
    if (dismissedKey === key) return null;

    return (
      <div
        data-testid="ota-native-update-banner"
        className="p-3.5 mb-4 bg-amber-950/40 border border-amber-700/60 rounded-2xl flex items-center justify-between gap-3 animate-fade-in"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 bg-amber-500/15 text-amber-400 rounded-xl shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-white">
              Nova versão do app disponível (v{state.remoteManifest.nativeVersion})
            </h4>
            <p className="text-[11px] text-slate-300 truncate">
              {state.remoteManifest.notes || 'Baixe o novo APK para receber melhorias nativas.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <a
            href={state.remoteManifest.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="ota-download-apk-link"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all active:scale-95"
          >
            <Download className="w-3.5 h-3.5" />
            Baixar APK
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => setDismissedKey(key)}
            aria-label="Dispensar aviso de atualização"
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (state.status === 'ready-to-reload' && state.downloadedVersion) {
    const key = `web-${state.downloadedVersion}`;
    if (dismissedKey === key) return null;

    return (
      <div
        data-testid="ota-web-update-banner"
        className="p-3.5 mb-4 bg-teal-950/40 border border-teal-700/60 rounded-2xl flex items-center justify-between gap-3 animate-fade-in"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 bg-teal-500/15 text-teal-400 rounded-xl shrink-0">
            <RefreshCw className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-white">
              Atualização pronta (v{state.downloadedVersion})
            </h4>
            <p className="text-[11px] text-slate-300">
              Será aplicada ao reiniciar ou toque para atualizar agora.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onApplyUpdate}
            data-testid="ota-apply-now-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all active:scale-95"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar agora
          </button>
          <button
            type="button"
            onClick={() => setDismissedKey(key)}
            aria-label="Dispensar aviso de atualização"
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
};
