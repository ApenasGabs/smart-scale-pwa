import React, { useState } from 'react';
import { BluetoothStatus, WeightUnit } from '../types';
import { formatWeight, formatWeightValue } from '../services/units';
import { BluetoothScaleService, CHROME_EXPERIMENTAL_FLAG_URL, ANDROID_APK_RELEASES_URL } from '../services/bluetooth';
import {
  Bluetooth,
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
  onConnect: () => void;
  onDisconnect: () => void;
  onSimulate: () => void;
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
  onConnect,
  onDisconnect,
  onSimulate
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
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Buscando balança BLE...
          </span>
        );
      case 'connecting':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Conectando GATT...
          </span>
        );
      case 'measuring':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-teal-500/20 text-teal-300 border border-teal-500/40 animate-pulse">
            <Radio className="w-3.5 h-3.5 animate-pulse text-teal-400" />
            {deviceName ? `${deviceName}` : 'Escutando... Suba na balança'}
          </span>
        );
      case 'connected':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> {deviceName || 'Balança Conectada'}
          </span>
        );
      case 'stabilized':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Peso Estabilizado
          </span>
        );
      case 'error':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <AlertTriangle className="w-3.5 h-3.5" /> Falha na conexão
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
            <span className="w-2 h-2 rounded-full bg-slate-500" /> Balança desconectada
          </span>
        );
    }
  };

  const deltaTarget = targetWeight ? Number((weight - targetWeight).toFixed(1)) : null;
  const isIdle = status === 'disconnected' || status === 'error' || status === 'unsupported';

  return (
    <div className="relative flex flex-col items-center justify-center p-5 sm:p-6 bg-slate-800 border border-slate-700/80 rounded-3xl shadow-md">
      {/* Top Status & Controls */}
      <div className="w-full flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {getStatusBadge()}
          {protocol && (
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-700 text-slate-300 font-mono">
              {protocol}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isIdle ? (
            <>
              <button
                type="button"
                onClick={onStartPassiveScan}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-brand-500 hover:bg-brand-600 active:scale-95 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-brand-500/20 transition-all"
              >
                <Radio className="w-4 h-4" /> Escutar Broadcast (OKOK)
              </button>
              <button
                type="button"
                onClick={onConnect}
                title="Pareamento tradicional GATT (para balanças conectáveis)"
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-700 hover:bg-slate-600 active:scale-95 text-slate-100 font-semibold text-xs rounded-xl border border-slate-600/60 transition-all"
              >
                <Bluetooth className="w-3.5 h-3.5 text-sky-400" /> Parear GATT
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onDisconnect}
              className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold rounded-xl transition-all"
            >
              Desconectar
            </button>
          )}

          <button
            type="button"
            onClick={onSimulate}
            title="Simular pesagem sem balança física"
            className="px-2.5 py-2 bg-slate-700/60 hover:bg-slate-700 text-slate-300 text-xs rounded-xl border border-slate-600/50 hover:border-slate-500 transition-all"
          >
            Simular
          </button>
        </div>
      </div>

      {/* Erro amigável */}
      {errorMessage && (
        <div className="w-full mb-3 p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Orientações específicas para Android / Flag Chrome */}
      {isIdle && !BluetoothScaleService.isNativePlatform() && !isPassiveScanSupported && (
        <div className="w-full mb-3 p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs text-amber-100 space-y-2">
          <p className="font-bold text-amber-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Ative o Scanner Passivo no Chrome (1x) para balanças OKOK
          </p>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Balanças OKOK enviam o peso por broadcast não-conectável e por isso <strong>não aparecem no popup de pareamento</strong>. Para captar o peso direto no navegador Android:
          </p>
          <ol className="list-decimal list-inside text-slate-200 space-y-1 text-[11px]">
            <li>Copie o endereço abaixo e cole na barra de endereços do Chrome:</li>
            <li>Mude para <strong>Enabled</strong> e toque em <strong>Relaunch</strong> (reiniciar o Chrome).</li>
            <li>Volte aqui, <strong>suba na balança</strong> para acender o visor e toque em <strong>Escutar Broadcast (OKOK)</strong>.</li>
          </ol>
          <div className="flex items-center gap-2 pt-1">
            <code className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-700 text-[10px] text-brand-300 truncate">
              {CHROME_EXPERIMENTAL_FLAG_URL}
            </code>
            <button
              type="button"
              onClick={handleCopyFlagUrl}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-semibold shrink-0 transition-colors"
            >
              {flagCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {flagCopied ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
          <p className="text-[10px] text-slate-400">
            Dica Android: feche o app oficial OKOK em segundo plano e verifique se o Chrome tem permissão de <strong>Dispositivos por perto / Localização</strong>. Ou baixe o{' '}
            <a
              href={ANDROID_APK_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-300 hover:text-brand-200 underline font-semibold"
            >
              App Android (.apk)
            </a>
            .
          </p>
        </div>
      )}

      {isIdle && isPassiveScanSupported && (
        <div className="w-full mb-3 p-3 bg-brand-500/10 border border-brand-500/20 rounded-2xl text-xs text-brand-300 flex items-start gap-2.5">
          <Radio className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-brand-200">Scanner Passivo BLE pronto!</p>
            <ol className="list-decimal list-inside text-slate-300 space-y-0.5 mt-1 text-[11px]">
              <li>Toque em <strong>Escutar Broadcast (OKOK)</strong> e aceite a permissão de scan.</li>
              <li>Suba descalço na balança para <strong>acender o display</strong> — o peso aparece automaticamente.</li>
            </ol>
          </div>
        </div>
      )}

      {/* Main Digital Display */}
      <div className="relative my-4 flex flex-col items-center justify-center w-64 h-64 rounded-full border-4 border-slate-700/60 bg-gradient-to-b from-slate-900 via-slate-900/90 to-slate-950 shadow-inner">
        {/* Animated Ring when Measuring */}
        {status === 'measuring' && (
          <div className="absolute inset-0 rounded-full border-4 border-brand-400 animate-ping opacity-25" />
        )}
        
        {/* Glow */}
        <div className={`absolute inset-4 rounded-full blur-2xl transition-all duration-700 ${
          isStabilized ? 'bg-emerald-500/15' : status === 'measuring' ? 'bg-brand-500/20' : 'bg-transparent'
        }`} />

        <div className="z-10 flex flex-col items-center">
          <span className="text-xs uppercase tracking-widest text-slate-400 font-semibold mb-1">
            Massa Corporal
          </span>
          <div className="flex items-baseline">
            <span className="text-5xl font-black tracking-tight text-white font-mono">
              {weight > 0 ? formatWeightValue(weight, weightUnit, 1) : '--.-'}
            </span>
            <span className="text-xl font-bold text-brand-400 ml-1.5">{weightUnit}</span>
          </div>

          {deltaTarget !== null && targetWeight !== undefined && weight > 0 && (
            <div className="flex items-center gap-1 mt-2 text-xs font-medium text-slate-400">
              <Target className="w-3.5 h-3.5 text-brand-400" />
              <span>
                {formatWeight(deltaTarget, weightUnit, { signed: true })} da meta ({formatWeight(targetWeight, weightUnit)})
              </span>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-400 text-center mt-2 max-w-xs">
        Suba descalço na balança para fechar o circuito elétrico dos sensores metálicos de bioimpedância.
      </p>
    </div>
  );
};
