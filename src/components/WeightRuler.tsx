import React from 'react';
import { HeightUnit, WeightUnit } from '../types';
import { formatHeight, formatWeight, formatWeightValue } from '../services/units';
import {
  classifyWeightByRuler,
  computeWeightRulerThresholds,
  getWeightRulerPositionPct,
  METRIC_BADGE_CLASSES
} from '../services/measurementAnalysis';

interface WeightRulerProps {
  weightKg: number;
  heightCm: number;
  weightUnit?: WeightUnit;
  heightUnit?: HeightUnit;
}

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
      ? 'border-brand bg-brand text-on-brand'
      : classification.tone === 'emerald'
        ? 'border-success bg-success text-on-brand dark:text-bg-app'
        : classification.tone === 'amber'
          ? 'border-warning bg-warning text-on-brand dark:text-bg-app'
          : 'border-danger bg-danger text-on-brand dark:text-bg-app';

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
          className={`px-2.5 py-0.5 text-xs font-bold rounded-full border ${METRIC_BADGE_CLASSES[classification.tone]}`}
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

          {/* 4 segments + Exact marker dot centered on bar only */}
          <div className="relative">
            <div className="grid grid-cols-4 gap-0.5 h-3.5 rounded-full overflow-hidden bg-bg-app border border-border">
              <div className="bg-range-low" title="Baixo" />
              <div className="bg-range-healthy" title="Saudável" />
              <div className="bg-range-over" title="Alto" />
              <div className="bg-range-obese" title="Obeso" />
            </div>

            <div
              data-testid="weight-ruler-dot"
              style={{ left: `${positionPct}%` }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-surface border-2 border-text-primary shadow-md pointer-events-none z-10"
            />
          </div>

          {/* Threshold ticks at 25%, 50%, 75% */}
          <div className="relative h-5 mt-2 text-[10px] font-mono text-text-secondary">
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
          <span className={classification.id === 'low' ? 'text-brand dark:text-text-primary font-bold' : 'text-text-muted'}>
            Baixo
          </span>
          <span className={classification.id === 'healthy' ? 'text-success font-bold' : 'text-text-muted'}>
            Saudável
          </span>
          <span className={classification.id === 'high' ? 'text-warning font-bold' : 'text-text-muted'}>
            Alto
          </span>
          <span className={classification.id === 'obese' ? 'text-danger font-bold' : 'text-text-muted'}>
            Obeso
          </span>
        </div>
      </div>
    </section>
  );
};
