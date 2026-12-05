import React from 'react';
import { HeightUnit, WeightUnit } from '../types';
import {
  classifyWeightByRuler,
  computeWeightRulerThresholds,
  getWeightRulerPositionPct,
  MetricBadgeTone
} from '../services/measurementAnalysis';
import { convertWeightFromKg, formatHeight, formatWeight } from '../services/units';

interface WeightRulerProps {
  weightKg: number;
  heightCm: number;
  weightUnit?: WeightUnit;
  heightUnit?: HeightUnit;
}

const BADGE_CLASSES: Record<MetricBadgeTone, string> = {
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  teal: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  orange: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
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
      ? 'border-sky-400 bg-sky-500 text-slate-950'
      : classification.tone === 'emerald'
        ? 'border-emerald-400 bg-emerald-500 text-slate-950'
        : classification.tone === 'amber'
          ? 'border-amber-400 bg-amber-500 text-slate-950'
          : 'border-rose-400 bg-rose-500 text-white';

  return (
    <section
      aria-label="Régua graduada de peso personalizada pela altura"
      className="p-4 sm:p-5 bg-slate-800/70 border border-slate-700/70 rounded-2xl space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Régua de Peso Personalizada
          </h3>
          <p className="text-[11px] text-slate-400">
            Limiares proporcionais à altura de <strong className="text-slate-200">{formatHeight(thresholds.heightCm, heightUnit)}</strong>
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
            className="absolute -top-2.5 -translate-x-1/2 w-0.5 h-2.5 bg-white/90 rounded-full pointer-events-none z-10"
          />

          {/* 4 segments */}
          <div className="grid grid-cols-4 gap-0.5 h-3.5 rounded-full overflow-hidden bg-slate-900 border border-slate-700/80">
            <div className="bg-sky-500/80" title="Baixo" />
            <div className="bg-emerald-500/85" title="Saudável" />
            <div className="bg-amber-500/85" title="Alto" />
            <div className="bg-rose-500/85" title="Obeso" />
          </div>

          {/* Exact marker dot on bar */}
          <div
            style={{ left: `${positionPct}%` }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-950 shadow-md pointer-events-none z-10"
          />

          {/* Threshold ticks at 25%, 50%, 75% */}
          <div className="relative h-5 mt-1.5 text-[10px] font-mono text-slate-300">
            <span className="absolute left-[25%] -translate-x-1/2 whitespace-nowrap">
              {convertWeightFromKg(thresholds.lowMaxKg, weightUnit).toFixed(1)}
            </span>
            <span className="absolute left-[50%] -translate-x-1/2 whitespace-nowrap">
              {convertWeightFromKg(thresholds.healthyMaxKg, weightUnit).toFixed(1)}
            </span>
            <span className="absolute left-[75%] -translate-x-1/2 whitespace-nowrap">
              {formatWeight(thresholds.highMaxKg, weightUnit)}
            </span>
          </div>
        </div>

        {/* Category labels */}
        <div className="grid grid-cols-4 text-center text-[11px] font-semibold mt-1">
          <span className={classification.id === 'low' ? 'text-sky-300' : 'text-slate-400'}>
            Baixo
          </span>
          <span className={classification.id === 'healthy' ? 'text-emerald-300' : 'text-slate-400'}>
            Saudável
          </span>
          <span className={classification.id === 'high' ? 'text-amber-300' : 'text-slate-400'}>
            Alto
          </span>
          <span className={classification.id === 'obese' ? 'text-rose-300' : 'text-slate-400'}>
            Obeso
          </span>
        </div>
      </div>
    </section>
  );
};
