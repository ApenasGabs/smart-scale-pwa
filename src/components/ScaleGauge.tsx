import React, { useState } from 'react';
import { BluetoothStatus, WeightUnit } from '../types';
import { formatWeight, formatWeightValue } from '../services/units';
import { BluetoothScaleService, CHROME_EXPERIMENTAL_FLAG_URL, ANDROID_APK_RELEASES_URL } from '../services/bluetooth';
import {
  CheckCircle2,
  Loader2,
  Target,
  AlertTriangle,
  Radio,
  Copy,
  Check
} from 'lucide-react';

interface ScaleGaugeProps {
  weight: number;
  isStabilized: boolean;
  status: BluetoothStatus;
  targetWeight?: number;
  weightUnit?: WeightUnit;
  deviceName?: string;
  protocol?: string;
  isPassiveScanSupported: boolean;
  errorMessage?: string | null;
  onStartPassiveScan: () => void;
  onConnect?: () => void;
  onDisconnect: () => void;
  onSimulate?: () => void;
}

export const ScaleGauge: React.FC<ScaleGaugeProps> = ({
  weight,
  isStabilized,
  status,
  targetWeight,
  weightUnit = 'kg',
  deviceName,
  protocol,
  isPassiveScanSupported,
  errorMessage,
  onStartPassiveScan,
  onDisconnect
}) => {
  const [flagCopied, setFlagCopied] = useState(false);

  const handleCopyFlagUrl = async () => {
    try {
      await navigator.clipboard.writeText(CHROME_EXPERIMENTAL_FLAG_URL);
      setFlagCopied(true);
      window.setTimeout(() => setFlagCopied(false), 2000);
    } catch {
      // Fallback silencioso se o navegador bloquear clipboard
    }
  };

  const getStatusBadge = () => {
    switch (status) {
      case 'scanning':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-warning-tint text-warning border border-warning/30">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Buscando balança BLE...
          </span>
        );
      case 'connecting':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-brand-tint text-brand dark:text-text-primary border border-brand/30">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Conectando GATT...
          </span>
        );
      case 'measuring':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-brand-tint text-brand dark:text-text-primary border border-brand/40 animate-pulse">
            <Radio className="w-3.5 h-3.5 animate-pulse text-brand dark:text-text-primary" />
            {deviceName ? `${deviceName}` : 'Escutando... Suba na balança'}
          </span>
        );
      case 'connected':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-success/15 text-success border border-success/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> {deviceName || 'Balança Conectada'}
          </span>
        );
      case 'stabilized':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-success/15 text-success border border-success/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Peso Estabilizado
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-danger-tint text-danger border border-danger/30">
            <AlertTriangle className="w-3.5 h-3.5" /> Falha na conexão
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-bg-app text-text-muted border border-border">
            <span className="w-2 h-2 rounded-full bg-text-muted" /> Balança desconectada
          </span>
        );
    }
  };

  const deltaTarget = targetWeight ? Number((weight - targetWeight).toFixed(1)) : null;
  const isIdle = status === 'disconnected' || status === 'error' || status === 'unsupported';

  return (
    <div className="relative flex flex-col items-center justify-center p-5 sm:p-6 bg-surface border border-border rounded-3xl shadow-sm">
      {/* Top Status & Controls */}
      <div className="w-full flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {getStatusBadge()}
          {protocol && (
            <span className="text-[10px] px-2 py-0.5 rounded bg-bg-app border border-border text-text-secondary font-mono">
              {protocol}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isIdle ? (
            <button
              type="button"
              onClick={onStartPassiveScan}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-brand hover:opacity-90 active:scale-95 text-on-brand font-bold text-xs rounded-xl shadow-sm transition-all"
            >
              <Radio className="w-4 h-4" /> Escutar Broadcast (OKOK)
            </button>
          ) : (
            <button
              type="button"
              onClick={onDisconnect}
              className="px-3.5 py-2 bg-bg-app hover:bg-border/40 text-text-primary border border-border text-xs font-semibold rounded-xl transition-all"
            >
              Desconectar
            </button>
          )}
        </div>
      </div>

      {/* Erro amigável */}
      {errorMessage && (
        <div className="w-full mb-3 p-3 bg-danger-tint border border-danger/30 rounded-2xl text-xs text-danger flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Orientações específicas para Android / Flag Chrome */}
      {isIdle && !BluetoothScaleService.isNativePlatform() && !isPassiveScanSupported && (
        <div className="w-full mb-3 p-3.5 bg-warning-tint border border-warning/30 rounded-2xl text-xs text-text-secondary space-y-2">
          <p className="font-bold text-warning flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Ative o Scanner Passivo no Chrome (1x) para balanças OKOK
          </p>
          <p className="text-[11px] text-text-secondary leading-relaxed">
            Balanças OKOK enviam o peso por broadcast não-conectável e por isso <strong className="text-text-primary">não aparecem no popup de pareamento</strong>. Para captar o peso direto no navegador Android:
          </p>
          <ol className="list-decimal list-inside text-text-secondary space-y-1 text-[11px]">
            <li>Copie o endereço abaixo e cole na barra de endereços do Chrome:</li>
            <li>Mude para <strong className="text-text-primary">Enabled</strong> e toque em <strong className="text-text-primary">Relaunch</strong> (reiniciar o Chrome).</li>
            <li>Volte aqui, <strong className="text-text-primary">suba na balança</strong> para acender o visor e toque em <strong className="text-text-primary">Escutar Broadcast (OKOK)</strong>.</li>
          </ol>
          <div className="flex items-center gap-2 pt-1">
            <code className="flex-1 px-2.5 py-1.5 rounded-lg bg-surface border border-border text-[10px] text-brand dark:text-text-primary truncate">
              {CHROME_EXPERIMENTAL_FLAG_URL}
            </code>
            <button
              type="button"
              onClick={handleCopyFlagUrl}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface hover:bg-bg-app border border-warning/40 text-warning text-[11px] font-semibold shrink-0 transition-colors"
            >
              {flagCopied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
              {flagCopied ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
          <p className="text-[10px] text-text-muted">
            Dica Android: feche o app oficial OKOK em segundo plano e verifique se o Chrome tem permissão de <strong className="text-text-secondary">Dispositivos por perto / Localização</strong>. Ou baixe o{' '}
            <a
              href={ANDROID_APK_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand dark:text-text-primary hover:opacity-80 underline font-semibold"
            >
              App Android (.apk)
            </a>
            .
          </p>
        </div>
      )}

      {isIdle && isPassiveScanSupported && (
        <div className="w-full mb-3 p-3 bg-brand-tint/60 border border-brand/30 rounded-2xl text-xs text-text-secondary flex items-start gap-2.5">
          <Radio className="w-4 h-4 text-brand dark:text-text-primary shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-brand dark:text-text-primary">Scanner Passivo BLE pronto!</p>
            <ol className="list-decimal list-inside text-text-secondary space-y-0.5 mt-1 text-[11px]">
              <li>Toque em <strong className="text-text-primary">Escutar Broadcast (OKOK)</strong> e aceite a permissão de scan.</li>
              <li>Suba descalço na balança para <strong className="text-text-primary">acender o display</strong> — o peso aparece automaticamente.</li>
            </ol>
          </div>
        </div>
      )}

      {/* Main Digital Display */}
      <div className="relative my-4 flex flex-col items-center justify-center w-64 h-64 rounded-full border-4 border-border bg-bg-app shadow-inner">
        {/* Animated Ring when Measuring */}
        {status === 'measuring' && (
          <div className="absolute inset-0 rounded-full border-4 border-brand animate-ping opacity-25" />
        )}
        
        {/* Glow */}
        <div className={`absolute inset-4 rounded-full blur-2xl transition-all duration-700 ${
          isStabilized ? 'bg-success/15' : status === 'measuring' ? 'bg-brand/20' : 'bg-transparent'
        }`} />

        <div className="z-10 flex flex-col items-center">
          <span className="text-xs uppercase tracking-widest text-text-muted font-semibold mb-1">
            Massa Corporal
          </span>
          <div className="flex items-baseline">
            <span className="text-5xl font-black tracking-tight text-text-primary font-mono">
              {weight > 0 ? formatWeightValue(weight, weightUnit, 1) : '--.-'}
            </span>
            <span className="text-xl font-bold text-brand dark:text-text-secondary ml-1.5">{weightUnit}</span>
          </div>

          {deltaTarget !== null && targetWeight !== undefined && weight > 0 && (
            <div className="flex items-center gap-1 mt-2 text-xs font-medium text-text-secondary">
              <Target className="w-3.5 h-3.5 text-brand" />
              <span>
                {formatWeight(deltaTarget, weightUnit, { signed: true })} da meta ({formatWeight(targetWeight, weightUnit)})
              </span>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-text-muted text-center mt-2 max-w-xs">
        Suba descalço na balança para fechar o circuito elétrico dos sensores metálicos de bioimpedância.
      </p>
    </div>
  );
};
