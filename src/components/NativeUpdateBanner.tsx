import React, { useState } from 'react';
import { Download, ExternalLink, Smartphone, X } from 'lucide-react';
import { DEFAULT_APK_DOWNLOAD_URL, OtaCheckResult } from '../services/otaUpdater';

interface NativeUpdateBannerProps {
  otaResult: OtaCheckResult | null;
}

export const NativeUpdateBanner: React.FC<NativeUpdateBannerProps> = ({ otaResult }) => {
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed || otaResult?.status !== 'native-update-required') {
    return null;
  }

  const apkUrl = otaResult.apkUrl || otaResult.remote?.apkUrl || DEFAULT_APK_DOWNLOAD_URL;
  const nextNativeVersion = otaResult.remote?.nativeVersion;

  return (
    <div
      data-testid="native-update-banner"
      className="p-3.5 mb-4 bg-surface glass-surface border border-brand/40 rounded-2xl flex items-center justify-between gap-3 animate-fade-in"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="p-2 bg-brand-tint text-brand dark:text-text-primary rounded-xl shrink-0">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h4 className="text-xs font-bold text-text-primary">
            Nova versão do APK disponível{nextNativeVersion ? ` (v${nextNativeVersion})` : ''}
          </h4>
          <p className="text-[11px] text-text-secondary">
            Esta atualização inclui melhorias nativas no Android. Baixe o novo APK para atualizar.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <a
          href={apkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand hover:opacity-90 text-on-brand font-bold text-xs rounded-xl shadow-md transition-all active:scale-95"
        >
          <Download className="w-3.5 h-3.5" /> Baixar APK
          <ExternalLink className="w-3 h-3" />
        </a>
        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          aria-label="Fechar aviso de atualização do APK"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-text-muted hover:text-text-primary rounded-xl transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
