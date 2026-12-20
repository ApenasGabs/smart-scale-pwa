import React from 'react';
import { HealthRating, MeasurementRecord, WeightUnit } from '../types';
import { formatWeight, formatWeightValue } from '../services/units';
import { ChevronLeft } from 'lucide-react';

export interface WeighingResultViewProps {
  record: MeasurementRecord;
  previousRecord: MeasurementRecord | null;
  recentRecords: MeasurementRecord[];
  deviceName?: string;
  weightUnit: WeightUnit;
  onSave: () => void;
  onDiscard: () => void;
  onViewAllMetrics: () => void;
}

const getStatusColorClass = (rating: HealthRating): string => {
  if (rating === 'healthy') return 'text-success';
  if (rating === 'low') return 'text-brand';
  return 'text-warning';
};

const formatMeasurementSubtitle = (timestamp: string, scaleName: string): string => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return scaleName;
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
    return `Hoje, ${timeStr} · ${scaleName}`;
  }

  const dateStr = date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short'
  });
  return `${dateStr}, ${timeStr} · ${scaleName}`;
};

const formatSinceLabel = (previousTimestamp: string): string => {
  const prev = new Date(previousTimestamp);
  if (Number.isNaN(prev.getTime())) return 'desde a última';
  const weekday = prev.toLocaleDateString('pt-BR', { weekday: 'long' });
  const shortWeekday = weekday.split('-')[0];
  return `desde ${shortWeekday}`;
};

const buildInsightMessage = (
  record: MeasurementRecord,
  previousRecord: MeasurementRecord | null,
  recentRecords: MeasurementRecord[]
): string => {
  if (!previousRecord) {
    return 'Primeira medição registrada. Acompanhe suas próximas pesagens para ver sua tendência.';
  }
  const deltaKg = record.metrics.weightKg - previousRecord.metrics.weightKg;
  if (Math.abs(deltaKg) < 0.05) {
    return 'Peso estável em relação à sua medição anterior. Consistência ajuda a acompanhar sua evolução.';
  }
  if (deltaKg < 0 && recentRecords.length >= 3) {
    return 'Tendência de queda consistente nas últimas pesagens. Bom ritmo.';
  }
  if (deltaKg < 0) {
    return 'Abaixo da medição anterior. Continue mantendo sua rotina.';
  }
  return 'Pequena variação em relação à medição anterior. Hidratação e horário influenciam no peso diário.';
};

export const WeighingResultView: React.FC<WeighingResultViewProps> = ({
  record,
  previousRecord,
  recentRecords,
  deviceName,
  weightUnit,
  onSave,
  onDiscard,
  onViewAllMetrics
}) => {
  const scaleName = deviceName || 'OKOK Smart Scale';
  const mainWeightStr = formatWeightValue(record.metrics.weightKg, weightUnit, 1).replace(
    '.',
    ','
  );
  const deltaKg = previousRecord
    ? record.metrics.weightKg - previousRecord.metrics.weightKg
    : null;
  const deltaLabel =
    deltaKg !== null
      ? formatWeight(deltaKg, weightUnit, { decimals: 1, signed: true }).replace('.', ',')
      : null;

  const insight = buildInsightMessage(record, previousRecord, recentRecords);

  return (
    <div
      data-testid="weighing-result-view"
      className="min-h-[calc(100vh-2rem)] flex flex-col justify-between py-2 animate-fade-in"
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onDiscard}
              aria-label="Descartar medição e voltar"
              data-testid="weighing-result-back"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-border flex items-center justify-center text-text-primary hover:bg-bg-app transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={2} />
            </button>
            <h1 className="text-2xl font-bold text-text-primary tracking-tight">
              Pesagem concluída
            </h1>
          </div>

          <p className="text-sm font-medium text-text-muted">
            {formatMeasurementSubtitle(record.timestamp, scaleName)}
          </p>
        </div>

        {/* Peso grande + variação */}
        <div className="flex items-end justify-between gap-4 pt-1">
          <div className="flex items-baseline gap-2">
            <span
              data-testid="weighing-result-weight"
              className="font-display text-[88px] sm:text-[107px] leading-none font-extrabold text-text-primary tabular-nums"
            >
              {mainWeightStr}
            </span>
            <span className="font-display text-3xl sm:text-4xl font-bold text-text-secondary">
              {weightUnit}
            </span>
          </div>

          {deltaLabel && previousRecord && (
            <div className="text-right pb-2 shrink-0">
              <p
                className={`text-xl font-bold tabular-nums ${
                  deltaKg !== null && deltaKg <= 0 ? 'text-success' : 'text-warning'
                }`}
              >
                {deltaLabel}
              </p>
              <p className="text-xs font-medium text-text-muted">
                {formatSinceLabel(previousRecord.timestamp)}
              </p>
            </div>
          )}
        </div>

        {/* Card 3 métricas */}
        <section className="p-4 rounded-xl bg-surface border border-border space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-muted">IMC</p>
              <p className="text-[22px] font-bold text-text-primary tabular-nums">
                {String(record.metrics.bmi.value).replace('.', ',')}
              </p>
              <p
                className={`text-sm font-semibold truncate ${getStatusColorClass(
                  record.metrics.bmi.rating
                )}`}
              >
                {record.metrics.bmi.ratingLabel}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-sm font-medium text-text-muted">Gordura</p>
              <p className="text-[22px] font-bold text-text-primary tabular-nums">
                {String(record.metrics.bodyFatPercentage.value).replace('.', ',')}%
              </p>
              <p
                className={`text-sm font-semibold truncate ${getStatusColorClass(
                  record.metrics.bodyFatPercentage.rating
                )}`}
              >
                {record.metrics.bodyFatPercentage.ratingLabel}
              </p>
            </div>

            <div className="min-w-0">
              <p className="text-sm font-medium text-text-muted">Músculo</p>
              <p className="text-[22px] font-bold text-text-primary tabular-nums">
                {formatWeight(record.metrics.muscleMassKg.value, weightUnit, {
                  decimals: 1
                }).replace('.', ',')}
              </p>
              <p
                className={`text-sm font-semibold truncate ${getStatusColorClass(
                  record.metrics.muscleMassKg.rating
                )}`}
              >
                {record.metrics.muscleMassKg.ratingLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onViewAllMetrics}
            data-testid="weighing-result-all-metrics"
            className="min-h-[44px] inline-flex items-center text-sm font-bold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
          >
            Ver as 22 métricas
          </button>
        </section>

        {/* Bloco de insight */}
        <div className="p-4 rounded-xl bg-brand-tint">
          <p className="text-sm font-semibold text-text-primary leading-relaxed">
            {insight}
          </p>
        </div>
      </div>

      {/* Ações finais */}
      <div className="pt-6 pb-2 space-y-2">
        <button
          type="button"
          onClick={onSave}
          data-testid="weighing-save-button"
          className="w-full min-h-[52px] rounded-xl bg-brand text-on-brand text-base font-semibold hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Salvar pesagem
        </button>

        <button
          type="button"
          onClick={onDiscard}
          data-testid="weighing-discard-button"
          className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-text-secondary hover:text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Descartar esta medição
        </button>
      </div>
    </div>
  );
};
