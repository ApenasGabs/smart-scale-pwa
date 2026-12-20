import React from 'react';
import { BluetoothReading, BluetoothStatus, WeightUnit } from '../types';
import { formatWeightValue } from '../services/units';
import { AlertCircle, Check, ChevronLeft, Scale } from 'lucide-react';

export interface WeighingInProgressViewProps {
  status: BluetoothStatus;
  reading: BluetoothReading;
  deviceName?: string;
  weightUnit: WeightUnit;
  errorMessage?: string | null;
  onCancel: () => void;
  onManualFallback?: () => void;
}

export const WeighingInProgressView: React.FC<WeighingInProgressViewProps> = ({
  status,
  reading,
  deviceName,
  weightUnit,
  errorMessage,
  onCancel,
  onManualFallback
}) => {
  const scaleName = reading.deviceName || deviceName || 'OKOK Smart Scale';
  const hasScaleSignal =
    status === 'connected' || status === 'measuring' || reading.weightKg > 0;
  const hasWeightReading = reading.weightKg > 0;
  const isCalculating = reading.isStabilized && reading.weightKg > 0;

  const step1Done = hasScaleSignal;
  const step2Done = isCalculating;
  const step2Active = step1Done && !step2Done;
  const step3Active = isCalculating;

  const formattedProvisional = hasWeightReading
    ? formatWeightValue(reading.weightKg, weightUnit, 1).replace('.', ',')
    : '--,-';

  const steps = [
    {
      number: '1',
      label: 'Balança encontrada',
      state: step1Done ? 'done' : 'active'
    },
    {
      number: '2',
      label: 'Lendo o peso',
      state: step2Done ? 'done' : step2Active ? 'active' : 'pending'
    },
    {
      number: '3',
      label: 'Calculando composição',
      state: step3Active ? 'active' : 'pending'
    }
  ] as const;

  return (
    <div
      data-testid="weighing-in-progress-view"
      className="min-h-[calc(100vh-2rem)] flex flex-col justify-between py-2 animate-fade-in"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Voltar para Início"
            data-testid="weighing-back-button"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border flex items-center justify-center text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={2} />
          </button>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">
            Pesar agora
          </h1>
        </div>

        {/* Ilustração central */}
        <div className="flex justify-center pt-4 pb-2">
          <div
            aria-hidden="true"
            className="w-[200px] h-[200px] rounded-full bg-brand-tint flex items-center justify-center animate-pulse-slow motion-reduce:animate-none"
          >
            <div className="w-[140px] h-[140px] rounded-full bg-surface border-[3px] border-brand flex items-center justify-center text-brand">
              <Scale className="w-9 h-9" strokeWidth={2} />
            </div>
          </div>
        </div>

        {/* Título e instrução */}
        <div className="text-center space-y-2 max-w-sm mx-auto px-2">
          <h2 className="text-2xl font-bold text-text-primary">
            Suba na balança
          </h2>
          <p className="text-sm font-medium text-text-secondary leading-relaxed">
            Fique parada, descalça, até o peso estabilizar. Estamos escutando a{' '}
            {scaleName}.
          </p>
        </div>

        {/* 3 etapas */}
        <ol
          aria-label="Etapas da pesagem"
          className="max-w-xs mx-auto space-y-3.5 pt-1"
        >
          {steps.map((step) => {
            const isDone = step.state === 'done';
            const isActive = step.state === 'active';
            return (
              <li key={step.number} className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isDone
                      ? 'bg-success text-white'
                      : isActive
                        ? 'bg-brand text-on-brand'
                        : 'bg-surface border border-border text-text-muted'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : step.number}
                </span>
                <span
                  className={`text-base ${
                    isActive
                      ? 'font-bold text-text-primary'
                      : isDone
                        ? 'font-medium text-text-primary'
                        : 'font-medium text-text-muted'
                  }`}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>

        {/* Peso provisório */}
        <div className="text-center space-y-1 pt-2" aria-live="polite">
          <p className="text-sm font-medium text-text-muted">Peso provisório</p>
          <p
            data-testid="weighing-provisional-weight"
            className="font-display text-[56px] leading-none font-extrabold text-text-primary tabular-nums"
          >
            {formattedProvisional}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-warning-tint border border-border flex items-start gap-2.5 text-sm text-text-primary"
          >
            <AlertCircle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-medium">{errorMessage}</p>
              {onManualFallback && (
                <button
                  type="button"
                  onClick={onManualFallback}
                  className="min-h-[44px] inline-flex items-center text-sm font-semibold text-brand hover:underline"
                >
                  Registrar peso manualmente
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Cancelar */}
      <div className="pt-6 pb-2">
        <button
          type="button"
          onClick={onCancel}
          data-testid="weighing-cancel-button"
          className="w-full min-h-[52px] rounded-xl border border-brand bg-transparent text-brand text-base font-semibold hover:bg-brand-tint/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
};
