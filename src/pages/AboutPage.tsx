import React from 'react';
import { Activity, ChevronRight, Download, ShieldCheck } from 'lucide-react';
import { useAppController } from '../context/AppControllerContext';
import { DEFAULT_APK_DOWNLOAD_URL } from '../services/otaUpdater';

export const AboutPage: React.FC = () => {
  const { setIsBioimpedanceGuideOpen, otaVersionInfo, otaResult } = useAppController();
  const isNative = otaVersionInfo?.isNative ?? false;
  const apkDownloadUrl = otaResult?.apkUrl || otaResult?.remote?.apkUrl || DEFAULT_APK_DOWNLOAD_URL;
  return (
    <div className="p-6 bg-surface glass-surface border border-border rounded-2xl space-y-5 animate-fade-in text-sm text-text-secondary">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-brand-tint text-brand dark:text-text-primary rounded-2xl">
          <ShieldCheck className="w-6 h-6" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-text-primary">Privacidade & Código Aberto</h3>
          <p className="text-xs text-text-muted">Alternativa livre e sem rastreamento ao app OKOK</p>
        </div>
      </div>

      <div className="space-y-3 leading-relaxed text-xs">
        <p>
          O <strong>SmartScale PWA</strong> foi desenvolvido para conectar diretamente a balanças corporais inteligentes baseadas no protocolo <strong>Chipsea / OKOK</strong> através da <strong>Web Bluetooth API</strong>.
        </p>
        <div className="p-3.5 bg-bg-app border border-border rounded-xl space-y-1.5">
          <h4 className="font-semibold text-text-primary text-xs">Diferenciais e Garantias:</h4>
          <ul className="list-disc list-inside space-y-1 text-text-secondary">
            <li><strong>Zero Anúncios:</strong> Sem telas de publicidade ou cadastros forçados.</li>
            <li><strong>100% Offline:</strong> Todos os seus dados corporais permanecem salvos apenas no seu navegador.</li>
            <li><strong>Algoritmos do openScale:</strong> Modelos matemáticos de Deurenberg, Kushner e Mifflin-St Jeor para cálculo preciso de gordura, água e massa magra.</li>
            <li><strong>Exportação Livre:</strong> Exporte seu histórico em formato CSV compatível com o openScale a qualquer momento.</li>
          </ul>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setIsBioimpedanceGuideOpen(true)}
        data-testid="about-open-bioimpedance-guide"
        className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-bg-app border border-border flex items-center justify-between gap-3 text-left hover:border-brand transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Activity className="w-4 h-4 text-brand dark:text-text-primary shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold text-text-primary">
            Como funciona a bioimpedância (fórmulas e calculadora)
          </span>
        </span>
        <ChevronRight className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
      </button>

      {!isNative && (
        <a
          href={apkDownloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          download
          data-testid="about-download-apk"
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-brand text-on-brand flex items-center justify-between gap-3 text-left hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold">
              Baixar app Android (APK) — última build
            </span>
          </span>
          <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </a>
      )}

      <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
        <span>Licença GNU GPLv3</span>
        <a
          href="https://github.com/ApenasGabs/smart-scale-pwa"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-brand dark:text-text-primary hover:opacity-80 font-semibold"
        >
          <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
            />
          </svg>
          Repositório no GitHub
        </a>
      </div>
    </div>
  );
};
