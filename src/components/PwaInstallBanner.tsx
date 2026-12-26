import React, { useState, useEffect } from 'react';
import { BluetoothScaleService, ANDROID_APK_RELEASES_URL } from '../services/bluetooth';
import { Download, ExternalLink, Share, Smartphone, X, Info } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaInstallBanner: React.FC = () => {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const isNative = BluetoothScaleService.isNativePlatform();
  const isIOS = BluetoothScaleService.isIOS();
  const isAndroid = BluetoothScaleService.isAndroid();
  const isBTSupported = BluetoothScaleService.isSupported();

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isNative || isDismissed) return null;

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  // Banner para iOS sem Web Bluetooth nativo
  if (isIOS && !isBTSupported) {
    return (
      <div className="p-3.5 mb-4 bg-brand-tint/60 border border-brand/30 rounded-2xl flex items-start gap-3">
        <Info className="w-5 h-5 text-brand shrink-0 mt-0.5" />
        <div className="flex-1 text-xs text-text-secondary">
          <p className="font-semibold text-brand dark:text-text-primary mb-0.5">Dica para iPhone (iOS):</p>
          <p>
            O Safari da Apple restringe a Web Bluetooth API. Para conectar à sua balança diretamente no iPhone, abra este endereço no navegador gratuito <strong className="text-text-primary">Bluefy</strong> (App Store) ou adicione este app à Tela de Início via botão <Share className="w-3.5 h-3.5 inline mx-0.5 text-brand dark:text-text-primary" /> <em>Compartilhar</em>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          aria-label="Fechar dica"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-text-muted hover:text-text-primary rounded-xl shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  // Banner padrão para instalação PWA
  if (installPrompt) {
    return (
      <div className="p-3.5 mb-4 bg-brand-tint/60 border border-brand/30 rounded-2xl flex items-center justify-between gap-3 animate-fade-in">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-tint text-brand rounded-xl">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-text-primary">Instalar SmartScale PWA</h4>
            <p className="text-[11px] text-text-secondary">Tenha acesso rápido e 100% offline direto da sua tela inicial</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand hover:opacity-90 text-on-brand font-bold text-xs rounded-xl shadow-sm transition-all active:scale-95"
          >
            <Download className="w-3.5 h-3.5" /> Instalar
          </button>
          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Fechar aviso"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-text-muted hover:text-text-primary rounded-xl"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Banner discreto para APK Android nativo (quando rodando no navegador Android)
  if (isAndroid) {
    return (
      <div className="p-3.5 mb-4 bg-brand-tint/60 border border-brand/30 rounded-2xl flex items-center justify-between gap-3 animate-fade-in">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-tint text-brand rounded-xl shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-text-primary">App Android (APK) disponível</h4>
            <p className="text-[11px] text-text-secondary">
              Conecte balanças OKOK por BLE nativo sem precisar ativar flags no Chrome
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {installPrompt && (
            <button
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-surface hover:bg-bg-app text-text-primary border border-border font-semibold text-xs rounded-xl transition-all"
            >
              PWA
            </button>
          )}
          <a
            href={ANDROID_APK_RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand hover:opacity-90 text-on-brand font-bold text-xs rounded-xl shadow-sm transition-all active:scale-95"
          >
            <Download className="w-3.5 h-3.5" /> Baixar APK
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Fechar aviso"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-text-muted hover:text-text-primary rounded-xl"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
};
