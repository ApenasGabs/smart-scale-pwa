import React, { useState } from 'react';
import {
  Activity,
  Bluetooth,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Radio,
  Scale,
  SlidersHorizontal
} from 'lucide-react';
import {
  BleDiagnosticPacket,
  BluetoothReading,
  BluetoothStatus,
  WeightUnit
} from '../types';
import {
  ANDROID_APK_RELEASES_URL,
  BluetoothScaleService,
  CHROME_EXPERIMENTAL_FLAG_URL
} from '../services/bluetooth';
import { formatWeight } from '../services/units';
import { BleInspector } from './BleInspector';

export interface ScaleSettingsViewProps {
  status: BluetoothStatus;
  reading: BluetoothReading;
  deviceName?: string;
  lastMeasurementTimestamp?: string | null;
  isPassiveScanSupported: boolean;
  errorMessage?: string | null;
  diagnosticPackets: BleDiagnosticPacket[];
  weightUnit: WeightUnit;
  onBack: () => void;
  onStartPassiveScan: () => void;
  onConnectGatt: () => void;
  onDisconnect: () => void;
  onSimulate: () => void;
  onClearDiagnostics: () => void;
}

const formatLastWeighIn = (timestamp?: string | null): string => {
  if (!timestamp) return 'Nenhuma pesagem registrada';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Nenhuma pesagem registrada';

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const timeStr = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  if (isToday) {
    return `Última pesagem hoje, ${timeStr}`;
  }

  const dateStr = date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit'
  });
  return `Última pesagem ${dateStr}, ${timeStr}`;
};

export const ScaleSettingsView: React.FC<ScaleSettingsViewProps> = ({
  status,
  reading,
  deviceName,
  lastMeasurementTimestamp,
  isPassiveScanSupported,
  errorMessage,
  diagnosticPackets,
  weightUnit,
  onBack,
  onStartPassiveScan,
  onConnectGatt,
  onDisconnect,
  onSimulate,
  onClearDiagnostics
}) => {
  const [showInspector, setShowInspector] = useState(false);
  const [showActivationGuide, setShowActivationGuide] = useState(false);
  const [flagCopied, setFlagCopied] = useState(false);

  const isIdle = status === 'disconnected' || status === 'error' || status === 'unsupported';
  const isConnected = status === 'connected' || status === 'measuring';
  const isNative = BluetoothScaleService.isNativePlatform();

  const statusText = isConnected
    ? 'Conectada'
    : status === 'scanning' || status === 'connecting'
      ? 'Procurando balança…'
      : 'Desconectada';

  const statusColorClass = isConnected
    ? 'text-success'
    : status === 'scanning' || status === 'connecting'
      ? 'text-brand'
      : 'text-text-muted';

  const handleCopyFlagUrl = async () => {
    try {
      await navigator.clipboard.writeText(CHROME_EXPERIMENTAL_FLAG_URL);
      setFlagCopied(true);
      window.setTimeout(() => setFlagCopied(false), 2000);
    } catch {
      // Fallback silencioso se clipboard não estiver disponível
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" data-testid="scale-settings-view">
      {/* Cabeçalho com botão voltar */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar para Perfil"
            data-testid="scale-back-button"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border flex items-center justify-center text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={2} />
          </button>
          <h2 className="text-2xl font-bold text-text-primary tracking-tight">Balança</h2>
        </div>
        <p className="text-sm font-medium text-text-muted">
          Conexão e ferramentas de teste
        </p>
      </div>

      {/* Card de status da balança */}
      <section className="p-4 rounded-xl bg-surface border border-border space-y-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
            <Scale className="w-6 h-6" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold text-text-primary truncate">
              {reading.deviceName || deviceName || 'OKOK Smart Scale'}
            </p>
            <p className={`text-sm font-medium ${statusColorClass}`}>
              {statusText}
            </p>
          </div>
        </div>

        <p className="text-sm font-medium text-text-muted">
          {formatLastWeighIn(lastMeasurementTimestamp)}
        </p>

        {reading.weightKg > 0 && (
          <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-text-secondary">Leitura atual</span>
            <span className="text-base font-bold text-text-primary">
              {formatWeight(reading.weightKg, weightUnit)}{' '}
              <span className="text-xs font-medium text-text-muted">
                {reading.isStabilized ? '· Estabilizado' : '· Medindo…'}
              </span>
            </span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-xl bg-warning-tint border border-warning text-sm font-medium text-text-primary">
            {errorMessage}
          </div>
        )}
      </section>

      {/* Botão principal de pareamento / desconexão */}
      <button
        type="button"
        onClick={isIdle ? onStartPassiveScan : onDisconnect}
        data-testid="scale-pair-button"
        className="w-full min-h-[52px] px-4 rounded-xl bg-surface border border-brand text-brand text-base font-semibold hover:bg-brand-tint/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        {isIdle ? 'Parear outra balança' : 'Desconectar balança'}
      </button>

      {/* Seção: Ferramentas de teste */}
      <section className="space-y-3" aria-labelledby="scale-test-tools-heading">
        <div className="space-y-1">
          <h3 id="scale-test-tools-heading" className="text-xl font-bold text-text-primary">
            Ferramentas de teste
          </h3>
          <p className="text-sm font-medium text-text-muted">
            Para desenvolvimento e suporte. Não aparecem na tela Início.
          </p>
        </div>

        <div className="divide-y divide-border border-t border-b border-border">
          <button
            type="button"
            onClick={onConnectGatt}
            data-testid="scale-pair-gatt-button"
            className="w-full min-h-[72px] py-3 flex items-center gap-3.5 text-left hover:bg-surface/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
              <Bluetooth className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-text-primary">Parear GATT</p>
              <p className="text-sm font-medium text-text-muted">
                Escolher o dispositivo BLE manualmente
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-text-muted shrink-0" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={onSimulate}
            data-testid="scale-simulate-button"
            className="w-full min-h-[72px] py-3 flex items-center gap-3.5 text-left hover:bg-surface/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-text-primary">Simular pesagem</p>
              <p className="text-sm font-medium text-text-muted">
                Gerar uma medição de exemplo
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-text-muted shrink-0" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={() => setShowInspector((prev) => !prev)}
            aria-expanded={showInspector}
            data-testid="scale-ble-inspector-button"
            className="w-full min-h-[72px] py-3 flex items-center gap-3.5 text-left hover:bg-surface/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-brand-tint text-brand flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-text-primary flex items-center gap-2">
                <span>Inspetor BLE</span>
                {diagnosticPackets.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-brand-tint text-brand text-xs font-semibold">
                    {diagnosticPackets.length}
                  </span>
                )}
              </p>
              <p className="text-sm font-medium text-text-muted">
                Ver pacotes e serviços em tempo real
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-text-muted shrink-0" strokeWidth={2} />
          </button>
        </div>

        {showInspector && (
          <div className="pt-2" data-testid="scale-ble-inspector-panel">
            <BleInspector packets={diagnosticPackets} onClear={onClearDiagnostics} defaultOpen />
          </div>
        )}
      </section>

      {/* Aviso do Scanner Passivo */}
      {!isNative && !isPassiveScanSupported && (
        <section
          data-testid="scale-passive-scan-notice"
          className="p-4 rounded-xl bg-warning-tint border border-warning space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <Radio className="w-5 h-5 text-warning shrink-0 mt-0.5" strokeWidth={2} />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-warning">
                Scanner passivo desativado
              </h3>
              <p className="text-sm font-medium text-text-secondary">
                Para detectar a balança sem parear, ative a flag do Chrome e reinicie. Só é
                preciso uma vez.
              </p>
            </div>
          </div>

          {showActivationGuide && (
            <div className="p-3 rounded-xl bg-surface border border-border space-y-2">
              <div className="flex items-center gap-2">
                <code className="flex-1 px-2.5 py-2 rounded-lg bg-bg-app border border-border text-xs text-text-primary truncate">
                  {CHROME_EXPERIMENTAL_FLAG_URL}
                </code>
                <button
                  type="button"
                  onClick={handleCopyFlagUrl}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-brand-tint text-text-primary text-xs font-semibold shrink-0"
                >
                  {flagCopied ? (
                    <Check className="w-4 h-4 text-success" strokeWidth={2} />
                  ) : (
                    <Copy className="w-4 h-4" strokeWidth={2} />
                  )}
                  {flagCopied ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
              <p className="text-xs font-medium text-text-secondary">
                Ou baixe o{' '}
                <a
                  href={ANDROID_APK_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand font-semibold underline"
                >
                  App Android (.apk) nas GitHub Releases
                </a>
                .
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowActivationGuide((prev) => !prev)}
            className="min-h-[44px] inline-flex items-center text-sm font-bold text-brand hover:underline rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {showActivationGuide ? 'Ocultar instruções' : 'Ver como ativar'}
          </button>
        </section>
      )}
    </div>
  );
};
