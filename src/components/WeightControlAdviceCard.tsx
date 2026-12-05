import React from 'react';
import { WeightUnit } from '../types';
import { formatWeight } from '../services/units';
import {
  getMetricMarkerPct,
  METRIC_BADGE_CLASSES,
  WeightControlBarItem
} from '../services/measurementAnalysis';
import { Dumbbell, Flame, Scale, Target } from 'lucide-react';

interface WeightControlAdviceCardProps {
  idealWeightKg: number;
  currentWeightKg: number;
  targetWeightKg?: number;
  summary: string;
  items: WeightControlBarItem[];
  weightUnit?: WeightUnit;
}

const ITEM_ICON: Record<WeightControlBarItem['id'], React.ReactNode> = {
  weight: <Scale className="w-4 h-4 text-brand-400" />,
  muscle: <Dumbbell className="w-4 h-4 text-teal-400" />,
  fat: <Flame className="w-4 h-4 text-amber-400" />
};

const formatSignedUnit = (delta: number, unit: WeightUnit): string => {
  if (Math.abs(delta) < 0.05) return `0.0 ${unit}`;
  return formatWeight(delta, unit, { signed: true });
};

export const WeightControlAdviceCard: React.FC<WeightControlAdviceCardProps> = ({
  idealWeightKg,
  currentWeightKg,
  targetWeightKg,
  summary,
  items,
  weightUnit = 'kg'
}) => {
  return (
    <section
      aria-label="Dicas de controle de peso e metas recomendadas"
      className="p-4 sm:p-5 bg-slate-800/70 border border-slate-700/70 rounded-3xl space-y-4 shadow-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-white">Dicas de Controle de Peso</h3>
          <p className="text-[11px] text-slate-400">
            Ajustes recomendados para atingir o equilíbrio corporal ideal
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-brand-500/15 border border-brand-500/30">
          <Target className="w-4 h-4 text-brand-300 shrink-0" />
          <div>
            <span className="text-[10px] uppercase tracking-wider text-brand-200 block leading-none">
              Peso Ideal
            </span>
            <strong className="text-sm font-extrabold font-mono text-white">
              {formatWeight(idealWeightKg, weightUnit)}
            </strong>
          </div>
        </div>
      </div>

      {/* Personalized summary */}
      <div className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-700/60 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-200 leading-relaxed flex-1 min-w-[200px]">{summary}</p>
        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 shrink-0">
          <span>
            Atual: <strong className="text-white">{formatWeight(currentWeightKg, weightUnit)}</strong>
          </span>
          {targetWeightKg !== undefined && (
            <span>
              Sua meta: <strong className="text-brand-300">{formatWeight(targetWeightKg, weightUnit)}</strong>
            </span>
          )}
        </div>
      </div>

      {/* 3 Visual Goal Bars */}
      <div className="space-y-3">
        {items.map((item) => {
          const currentPct = getMetricMarkerPct(item.currentKg, 0, item.scaleMaxKg);
          const targetPct = getMetricMarkerPct(item.targetKg, 0, item.scaleMaxKg);
          const minPct = Math.min(currentPct, targetPct);
          const diffPct = Math.abs(currentPct - targetPct);
          const isAtTarget = Math.abs(item.deltaKg) < 0.05;

          const baseBarColor =
            item.id === 'muscle'
              ? 'bg-teal-500'
              : item.id === 'fat'
                ? 'bg-amber-500'
                : 'bg-brand-500';

          const deltaBarColor =
            item.deltaKg > 0 ? 'bg-sky-400/45 border-sky-300' : 'bg-rose-500/40 border-rose-300';

          return (
            <div
              key={item.id}
              data-testid={`weight-control-${item.id}`}
              className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-700/60 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-slate-800 border border-slate-700/70">
                    {ITEM_ICON[item.id]}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-slate-100">{item.label}</div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Atual {formatWeight(item.currentKg, weightUnit)} → Meta{' '}
                      <span className="text-slate-200 font-semibold">
                        {formatWeight(item.targetKg, weightUnit)}
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border font-mono ${
                    METRIC_BADGE_CLASSES[item.tone]
                  }`}
                >
                  {item.actionLabel} {isAtTarget ? `(0.0 ${weightUnit})` : formatSignedUnit(item.deltaKg, weightUnit)}
                </span>
              </div>

              {/* Dual Current vs Recommended Visual Bar */}
              <div className="relative h-3 w-full rounded-full bg-slate-950 border border-slate-700/70 overflow-visible">
                {/* Base bar up to min(current, target) */}
                <div
                  style={{ width: `${isAtTarget ? currentPct : minPct}%` }}
                  className={`h-full rounded-l-full transition-all duration-300 ${
                    isAtTarget ? 'rounded-r-full bg-emerald-500' : baseBarColor
                  }`}
                />

                {/* Difference segment between current and target */}
                {!isAtTarget && diffPct > 0.5 && (
                  <div
                    style={{ left: `${minPct}%`, width: `${diffPct}%` }}
                    className={`absolute inset-y-0 border-y border-dashed transition-all duration-300 ${deltaBarColor}`}
                  />
                )}

                {/* Recommended Target Vertical Marker */}
                <div
                  style={{ left: `${targetPct}%` }}
                  title={`Meta recomendada: ${formatWeight(item.targetKg, weightUnit)}`}
                  className="absolute -top-1 -bottom-1 -translate-x-1/2 w-0.5 bg-emerald-300 rounded-full pointer-events-none"
                />

                {/* Current Value Marker Dot */}
                <div
                  style={{ left: `${currentPct}%` }}
                  title={`Atual: ${formatWeight(item.currentKg, weightUnit)}`}
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-slate-950 shadow pointer-events-none"
                />
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>0 {weightUnit}</span>
                <span className="inline-flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-white inline-block" /> Atual
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <span className="w-0.5 h-2.5 bg-emerald-300 inline-block" /> Recomendado
                  </span>
                </span>
                <span className="font-mono">{formatWeight(item.scaleMaxKg, weightUnit, { decimals: 0 })}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
