import React, { useMemo, useState } from 'react';
import { MeasurementRecord, WeightUnit } from '../types';
import { formatWeight } from '../services/units';
import {
  buildSparklineGeometry,
  buildTrendSeries,
  computeTrendSummary,
  getMetricMeta,
  TrendMetricKey,
  TrendPeriodKey
} from '../services/dashboardMetrics';
import { X, TrendingUp } from 'lucide-react';

interface TrendChartModalProps {
  isOpen: boolean;
  records: MeasurementRecord[];
  privacyMode: boolean;
  weightUnit?: WeightUnit;
  onClose: () => void;
}

const METRIC_OPTIONS: Array<{ key: TrendMetricKey; label: string }> = [
  { key: 'weight', label: 'Peso' },
  { key: 'bodyFat', label: 'Gordura %' },
  { key: 'muscleMass', label: 'Massa Muscular' }
];

const PERIOD_OPTIONS: Array<{ key: TrendPeriodKey; label: string }> = [
  { key: '7d', label: '7d' },
  { key: '30d', label: '30d' },
  { key: '90d', label: '90d' },
  { key: 'all', label: 'Tudo' }
];

export const TrendChartModal: React.FC<TrendChartModalProps> = ({
  isOpen,
  records,
  privacyMode,
  weightUnit = 'kg',
  onClose
}) => {
  const [metric, setMetric] = useState<TrendMetricKey>('weight');
  const [period, setPeriod] = useState<TrendPeriodKey>('30d');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const meta = getMetricMeta(metric, weightUnit);
  const points = useMemo(
    () => buildTrendSeries(records, metric, period, new Date(), weightUnit),
    [records, metric, period, weightUnit]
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gráfico de evolução corporal"
      data-testid="trend-chart-modal"
      className="fixed inset-0 z-50 bg-slate-950/85 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/15 border border-brand-500/30 text-brand-400">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Evolução Temporal</h2>
              <p className="text-xs text-slate-400">
                {meta.label} • {points.length} {points.length === 1 ? 'medição' : 'medições'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar gráfico"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Metric Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-2xl">
          {METRIC_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setMetric(opt.key);
                setSelectedIndex(null);
              }}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-colors ${
                metric === opt.key
                  ? 'bg-brand-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Period Selector */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setPeriod(opt.key);
                  setSelectedIndex(null);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  period === opt.key
                    ? 'bg-brand-500/20 border-brand-500/50 text-brand-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {activePoint && (
            <div className="text-right">
              <span className="text-xs text-slate-400 mr-2">{activePoint.shortDate}:</span>
              <span className="text-sm font-extrabold font-mono text-white">
                {formatMetricValue(activePoint.value)}
              </span>
            </div>
          )}
        </div>

        {/* Interactive SVG Chart */}
        {points.length > 0 ? (
          <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-2xl">
            <svg
              viewBox="0 0 520 210"
              className="w-full h-52 overflow-visible"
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
                    stroke="#1e293b"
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
                      fill={isSelected ? '#ffffff' : meta.fillHex}
                      stroke={meta.fillHex}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                  </g>
                );
              })}
            </svg>

            {/* First / Middle / Last date labels */}
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-3 pt-1">
              <span>{points[0]?.shortDate}</span>
              {points.length > 2 && (
                <span>{points[Math.floor(points.length / 2)]?.shortDate}</span>
              )}
              <span>{points[points.length - 1]?.shortDate}</span>
            </div>
          </div>
        ) : (
          <div className="p-8 text-center bg-slate-950/70 border border-slate-800 rounded-2xl text-xs text-slate-400">
            Nenhuma medição encontrada neste período.
          </div>
        )}

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-800">
            <p className="text-[11px] text-slate-400">Atual</p>
            <p className="text-sm font-bold text-white font-mono mt-0.5">
              {formatMetricValue(summary.latestValue)}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-800">
            <p className="text-[11px] text-slate-400">Variação</p>
            <p className="text-sm font-bold text-brand-300 font-mono mt-0.5">
              {formatMetricDelta(summary.deltaValue)}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-800">
            <p className="text-[11px] text-slate-400">Mínimo</p>
            <p className="text-sm font-bold text-slate-200 font-mono mt-0.5">
              {formatMetricValue(summary.minValue)}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-800">
            <p className="text-[11px] text-slate-400">Máximo</p>
            <p className="text-sm font-bold text-slate-200 font-mono mt-0.5">
              {formatMetricValue(summary.maxValue)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
