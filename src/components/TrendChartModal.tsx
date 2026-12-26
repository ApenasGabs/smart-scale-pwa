import React, { useEffect, useMemo, useState } from 'react';
import { ChartPeriod, MeasurementRecord, WeightUnit } from '../types';
import { formatWeight } from '../services/units';
import {
  buildSparklineGeometry,
  buildTrendSeries,
  computeTrendSummary,
  getMetricMeta,
  TrendMetricKey,
  TrendPeriodKey
} from '../services/dashboardMetrics';
import { Calendar, X, TrendingUp } from 'lucide-react';

interface TrendChartModalProps {
  isOpen: boolean;
  records: MeasurementRecord[];
  privacyMode: boolean;
  weightUnit?: WeightUnit;
  defaultPeriod?: ChartPeriod;
  onClose: () => void;
}

const METRIC_OPTIONS: Array<{ key: TrendMetricKey; label: string }> = [
  { key: 'weight', label: 'Peso' },
  { key: 'bodyFat', label: 'Gordura %' },
  { key: 'muscleMass', label: 'Massa Muscular' }
];

const PERIOD_OPTIONS: Array<{ key: TrendPeriodKey; label: string; titleLabel: string }> = [
  { key: '7d', label: '7d', titleLabel: '7 dias' },
  { key: '30d', label: '30d', titleLabel: '30 dias' },
  { key: '90d', label: '3 meses', titleLabel: '3 meses' },
  { key: '1y', label: '1 ano', titleLabel: '1 ano' },
  { key: 'all', label: 'Tudo', titleLabel: 'Tudo' },
  { key: 'custom', label: 'Data', titleLabel: 'Período personalizado' }
];

export const TrendChartModal: React.FC<TrendChartModalProps> = ({
  isOpen,
  records,
  privacyMode,
  weightUnit = 'kg',
  defaultPeriod = '90d',
  onClose
}) => {
  const [metric, setMetric] = useState<TrendMetricKey>('weight');
  const [period, setPeriod] = useState<TrendPeriodKey>(defaultPeriod);
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPeriod(defaultPeriod);
      setSelectedIndex(null);
    }
  }, [isOpen, defaultPeriod]);

  const meta = getMetricMeta(metric, weightUnit);
  const points = useMemo(
    () =>
      buildTrendSeries(records, metric, period, new Date(), weightUnit, {
        startDate: customStartDate || undefined,
        endDate: customEndDate || undefined
      }),
    [records, metric, period, weightUnit, customStartDate, customEndDate]
  );
  const summary = useMemo(() => computeTrendSummary(points), [points]);
  const chart = useMemo(
    () =>
      buildSparklineGeometry(
        points.map((pt) => pt.value),
        520,
        210,
        24
      ),
    [points]
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeIdx =
    selectedIndex !== null && selectedIndex < points.length
      ? selectedIndex
      : points.length > 0
        ? points.length - 1
        : null;
  const activePoint = activeIdx !== null ? points[activeIdx] : null;
  const maskWeight = privacyMode && metric === 'weight';

  const formatMetricValue = (val: number | null): string => {
    if (val === null) return '--';
    if (maskWeight) return formatWeight(0, weightUnit, { privacyMode: true });
    return `${val.toFixed(meta.decimals)} ${meta.unit}`;
  };

  const formatMetricDelta = (val: number | null): string => {
    if (val === null) return '--';
    if (maskWeight) return formatWeight(0, weightUnit, { privacyMode: true });
    const sign = val > 0 ? '+' : '';
    return `${sign}${val.toFixed(meta.decimals)} ${meta.unit}`;
  };

  const activePeriodTitle =
    PERIOD_OPTIONS.find((opt) => opt.key === period)?.titleLabel ?? '3 meses';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Tendência — ${activePeriodTitle}`}
      data-testid="trend-chart-modal"
      className="fixed inset-0 z-50 bg-scrim/50 dark:bg-scrim/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-surface glass-surface border border-border rounded-t-3xl sm:rounded-3xl max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-brand-tint border border-brand/30 text-brand dark:text-text-primary shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-text-primary">
                Tendência — {activePeriodTitle}
              </h2>
              <p className="text-xs text-text-muted">
                {meta.label} • {points.length} {points.length === 1 ? 'medição' : 'medições'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar gráfico"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-bg-app hover:bg-border/40 text-text-secondary border border-border transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {/* Metric Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-bg-app border border-border rounded-2xl">
            {METRIC_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setMetric(opt.key);
                  setSelectedIndex(null);
                }}
                className={`min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center transition-colors ${
                  metric === opt.key
                    ? 'bg-brand text-on-brand'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Period Selector */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={period === opt.key}
                  onClick={() => {
                    setPeriod(opt.key);
                    setSelectedIndex(null);
                  }}
                  className={`min-h-[44px] min-w-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1 transition-colors ${
                    period === opt.key
                      ? 'bg-brand-tint border-brand/40 text-brand dark:text-text-primary'
                      : 'bg-bg-app border-border text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {opt.key === 'custom' && <Calendar className="w-3.5 h-3.5" aria-hidden="true" />}
                  {opt.label}
                </button>
              ))}
            </div>

            {activePoint && (
              <div className="text-right">
                <span className="text-xs text-text-muted mr-2">{activePoint.shortDate}:</span>
                <span className="text-sm font-extrabold font-mono text-text-primary">
                  {formatMetricValue(activePoint.value)}
                </span>
              </div>
            )}
          </div>

          {period === 'custom' && (
            <div
              data-testid="trend-custom-date-range"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 bg-bg-app border border-border rounded-2xl"
            >
              <label className="space-y-1">
                <span className="text-xs font-semibold text-text-muted">Data inicial</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => {
                    setCustomStartDate(e.target.value);
                    setSelectedIndex(null);
                  }}
                  aria-label="Data inicial do gráfico"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface border border-border text-sm text-text-primary"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-text-muted">Data final</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => {
                    setCustomEndDate(e.target.value);
                    setSelectedIndex(null);
                  }}
                  aria-label="Data final do gráfico"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface border border-border text-sm text-text-primary"
                />
              </label>
            </div>
          )}

          {/* Interactive SVG Chart */}
          {points.length > 0 ? (
            <div className="p-3 bg-bg-app border border-border rounded-2xl">
              <svg
                viewBox="0 0 520 210"
                className="w-full h-52 overflow-visible text-border"
                aria-label={`Gráfico de ${meta.label}`}
              >
                <defs>
                  <linearGradient id="trendModalFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={meta.fillHex} stopOpacity="0.32" />
                    <stop offset="100%" stopColor={meta.fillHex} stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Horizontal guide lines */}
                {[0.25, 0.5, 0.75].map((ratio) => {
                  const y = 24 + ratio * (210 - 48);
                  return (
                    <line
                      key={ratio}
                      x1={24}
                      y1={y}
                      x2={520 - 24}
                      y2={y}
                      stroke="currentColor"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  );
                })}

                {chart.areaPath && <path d={chart.areaPath} fill="url(#trendModalFill)" />}
                {chart.linePath && (
                  <path
                    d={chart.linePath}
                    fill="none"
                    stroke={meta.fillHex}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {chart.points.map((pt, idx) => {
                  const isSelected = idx === activeIdx;
                  return (
                    <g
                      key={points[idx].id}
                      className="cursor-pointer"
                      onClick={() => setSelectedIndex(idx)}
                    >
                      <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? 5.5 : 3.5}
                        fill={isSelected ? 'var(--color-surface)' : meta.fillHex}
                        stroke={meta.fillHex}
                        strokeWidth={isSelected ? 2.5 : 1.5}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* First / Middle / Last date labels */}
              <div className="flex items-center justify-between text-[10px] font-mono text-text-muted px-3 pt-1">
                <span>{points[0]?.shortDate}</span>
                {points.length > 2 && (
                  <span>{points[Math.floor(points.length / 2)]?.shortDate}</span>
                )}
                <span>{points[points.length - 1]?.shortDate}</span>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center bg-bg-app border border-border rounded-2xl text-xs text-text-muted">
              Nenhuma medição encontrada neste período.
            </div>
          )}

          {/* Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-surface glass-surface border border-border">
              <p className="text-[11px] text-text-muted">Atual</p>
              <p className="text-sm font-bold text-text-primary font-mono mt-0.5">
                {formatMetricValue(summary.latestValue)}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-surface glass-surface border border-border">
              <p className="text-[11px] text-text-muted">Variação</p>
              <p className="text-sm font-bold text-brand dark:text-text-primary font-mono mt-0.5">
                {formatMetricDelta(summary.deltaValue)}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-surface glass-surface border border-border">
              <p className="text-[11px] text-text-muted">Mínimo</p>
              <p className="text-sm font-bold text-text-secondary font-mono mt-0.5">
                {formatMetricValue(summary.minValue)}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-surface glass-surface border border-border">
              <p className="text-[11px] text-text-muted">Máximo</p>
              <p className="text-sm font-bold text-text-secondary font-mono mt-0.5">
                {formatMetricValue(summary.maxValue)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
