import React from 'react';
import { HeightUnit, WeightUnit } from '../types';
import { formatHeight, formatWeight, formatWeightValue } from '../services/units';
import {
  classifyWeightByRuler,
  computeWeightRulerThresholds,
  getWeightRulerPositionPct,
  MetricBadgeTone
} from '../services/measurementAnalysis';

interface WeightRulerProps {
  weightKg: number;
  heightCm: number;
  weightUnit?: WeightUnit;
  heightUnit?: HeightUnit;
}

const BADGE_CLASSES: Record<MetricBadgeTone, string> = {
  sky: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-600/30 dark:border-sky-500/30',
  emerald: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-600/30 dark:border-emerald-500/30',
  teal: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-600/30 dark:border-teal-500/30',
  amber: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-600/30 dark:border-amber-500/30',
  orange: 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-600/30 dark:border-orange-500/30',
  rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-600/30 dark:border-rose-500/30'
};

export const WeightRuler: React.FC<WeightRulerProps> = ({
  weightKg,
  heightCm,
  weightUnit = 'kg',
  heightUnit = 'cm'
}) => {
  const thresholds = computeWeightRulerThresholds(heightCm);
  const classification = classifyWeightByRuler(weightKg, thresholds);
  const positionPct = getWeightRulerPositionPct(weightKg, thresholds);
  const badgePct = Math.max(12, Math.min(88, positionPct));

  const pinBorderColor =
    classification.tone === 'sky'
      ? 'border-sky-600/50 dark:border-sky-400 bg-sky-700 dark:bg-sky-500 text-white dark:text-on-brand'
      : classification.tone === 'emerald'
        ? 'border-emerald-600/50 dark:border-emerald-400 bg-emerald-700 dark:bg-emerald-500 text-white dark:text-on-brand'
        : classification.tone === 'amber'
          ? 'border-amber-600/50 dark:border-amber-400 bg-amber-700 dark:bg-amber-500 text-white dark:text-on-brand'
          : 'border-rose-600/50 dark:border-rose-400 bg-rose-700 dark:bg-rose-600 text-white';

  return (
    <section
      aria-label="Régua graduada de peso personalizada pela altura"
      className="p-4 sm:p-5 bg-surface border border-border rounded-2xl space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
            Régua de Peso Personalizada
          </h3>
          <p className="text-[11px] text-text-muted">
            Limiares proporcionais à altura de <strong className="text-text-primary">{formatHeight(thresholds.heightCm, heightUnit)}</strong>
          </p>
        </div>

        <span
          className={`px-2.5 py-0.5 text-xs font-bold rounded-full border ${BADGE_CLASSES[classification.tone]}`}
        >
          {classification.label}
        </span>
      </div>

      {/* Indicator + Segmented Horizontal Bar */}
      <div className="pt-8 pb-6 px-1">
        <div className="relative">
          {/* Weight marker pin */}
          <div
            data-testid="weight-ruler-marker"
            style={{ left: `${badgePct}%` }}
            className="absolute -top-8 -translate-x-1/2 flex flex-col items-center pointer-events-none z-10"
          >
            <span
              className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold font-mono shadow-md border whitespace-nowrap ${pinBorderColor}`}
            >
              {formatWeight(weightKg, weightUnit)}
            </span>
          </div>
          <span
            style={{ left: `${positionPct}%` }}
            className="absolute -top-2.5 -translate-x-1/2 w-0.5 h-2.5 bg-text-primary rounded-full pointer-events-none z-10"
          />

          {/* 4 segments */}
          <div className="grid grid-cols-4 gap-0.5 h-3.5 rounded-full overflow-hidden bg-bg-app border border-border">
            <div className="bg-range-low" title="Baixo" />
            <div className="bg-range-healthy" title="Saudável" />
            <div className="bg-range-over" title="Alto" />
            <div className="bg-range-obese" title="Obeso" />
          </div>

          {/* Exact marker dot on bar */}
          <div
            style={{ left: `${positionPct}%` }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-surface border-2 border-text-primary shadow-md pointer-events-none z-10"
          />

          {/* Threshold ticks at 25%, 50%, 75% */}
          <div className="relative h-5 mt-1.5 text-[10px] font-mono text-text-secondary">
            <span className="absolute left-[25%] -translate-x-1/2 whitespace-nowrap">
              {formatWeightValue(thresholds.lowMaxKg, weightUnit, 1)}
            </span>
            <span className="absolute left-[50%] -translate-x-1/2 whitespace-nowrap">
              {formatWeightValue(thresholds.healthyMaxKg, weightUnit, 1)}
            </span>
            <span className="absolute left-[75%] -translate-x-1/2 whitespace-nowrap">
              {formatWeight(thresholds.highMaxKg, weightUnit)}
            </span>
          </div>
        </div>

        {/* Category labels */}
        <div className="grid grid-cols-4 text-center text-[11px] font-semibold mt-1">
          <span className={classification.id === 'low' ? 'text-sky-700 dark:text-sky-300 font-bold' : 'text-text-muted'}>
            Baixo
          </span>
          <span className={classification.id === 'healthy' ? 'text-emerald-700 dark:text-emerald-300 font-bold' : 'text-text-muted'}>
            Saudável
          </span>
          <span className={classification.id === 'high' ? 'text-amber-800 dark:text-amber-300 font-bold' : 'text-text-muted'}>
            Alto
          </span>
          <span className={classification.id === 'obese' ? 'text-rose-700 dark:text-rose-300 font-bold' : 'text-text-muted'}>
            Obeso
          </span>
        </div>
      </div>
    </section>
  );
};
